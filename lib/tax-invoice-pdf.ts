import { promises as fs } from 'fs';
import path from 'path';
import { PDFDocument, PDFPage, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import bidiFactory from 'bidi-js';
import sql from 'mssql';
import { executeSql } from './db';
import { formatLineItemDescription, LINE_DESCRIPTION_PDF_MAX } from './pdf-line-description';

const bidi = bidiFactory();

/** תיקיית נכסי ה-PDF: tax-invoice-template.pdf + פונט עברי. ניתן לשנות דרך .env */
function assetsDir(): string {
    return process.env.DELIVERY_PDF_ASSETS_DIR?.trim() || path.join(process.cwd(), 'pdf-assets');
}

const TEMPLATE_FILE = 'tax-invoice-template.pdf';
const FONT_FILE = 'NotoSansHebrew-Regular.ttf';
const FONT_BOLD_FILE = 'NotoSansHebrew-Bold.ttf';

/** סידור מחרוזת לסדר ויזואלי (RTL). */
function reorderRtl(text: string): string {
    if (!text) return '';
    const levels = bidi.getEmbeddingLevels(text, 'rtl');
    const chars = Array.from(text);

    const mirrored = bidi.getMirroredCharactersMap(text, levels);
    if (mirrored) {
        for (const [index, ch] of mirrored.entries()) {
            chars[index] = ch;
        }
    }

    const segments = bidi.getReorderSegments(text, levels);
    for (const [start, end] of segments) {
        const slice = chars.slice(start, end + 1).reverse();
        for (let i = 0; i < slice.length; i++) chars[start + i] = slice[i];
    }
    return chars.join('');
}

type Row = Record<string, unknown>;

function str(row: Row | undefined, ...keys: string[]): string {
    if (!row) return '';
    for (const k of keys) {
        const v = row[k];
        if (v != null && String(v).trim() !== '') return String(v).trim();
    }
    return '';
}

function toNum(v: unknown): number {
    if (v == null) return NaN;
    const n = typeof v === 'number' ? v : parseFloat(String(v));
    return Number.isFinite(n) ? n : NaN;
}

function formatDateLeadingZeros(value: unknown): string {
    if (value == null || value === '') return '';
    let d: Date | null = null;
    if (value instanceof Date) {
        d = value;
    } else {
        const text = String(value);
        const parsed = new Date(text);
        if (!Number.isNaN(parsed.getTime())) d = parsed;
        else {
            const m = text.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
            if (m) d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
        }
    }
    if (!d || Number.isNaN(d.getTime())) return String(value);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${dd}.${mm}.${d.getFullYear()}`;
}

/** מחזיר שעה בפורמט HH:MM. */
function formatTime(value: unknown): string {
    if (value == null || value === '') return '';
    if (value instanceof Date) {
        const hh = String(value.getHours()).padStart(2, '0');
        const mm = String(value.getMinutes()).padStart(2, '0');
        return `${hh}:${mm}`;
    }
    const s = String(value);
    const m = s.match(/(\d{1,2}):(\d{2})/);
    if (m) return `${m[1].padStart(2, '0')}:${m[2]}`;
    return s;
}

async function loadAsset(file: string): Promise<Buffer> {
    return fs.readFile(path.join(assetsDir(), file));
}

export type GeneratedTaxInvoice = {
    pdf: Buffer;
    customerName: string;
    pancheriaName: string;
};

/** נתוני חשבונית מס לציור על ה-template (אמיתי מה-DB או mock לבדיקות). */
export type TaxInvoiceData = {
    head: Row;
    lines: Row[];
    client: Row;
};

/**
 * מצייר את נתוני חשבונית המס על גבי pdf-assets/tax-invoice-template.pdf.
 * מקבל את הנתונים ישירות — מאפשר גם בדיקות עם נתוני mock ללא גישה ל-DB.
 *
 * הקואורדינטות זהות בבסיסן לתעודת המשלוח (אותו גודל דף A4) — יש לכוונן אותן
 * דרך עמוד הבדיקה /tax-invoice/pdf-test עד שהכול יושב במקום.
 *
 * ייעודי לחשבונית מס בלבד. חשבונית רגילה: lib/invoice-pdf.ts
 */
export async function renderTaxInvoicePdf(data: TaxInvoiceData): Promise<GeneratedTaxInvoice> {
    const { head, lines, client } = data;

    const customerName = str(head, 'CostomerName', 'CustomerName') || 'לקוח';
    const pancheriaName = str(client, 'ClientName') || 'פנצריה';

    const items = lines.map((row) => {
        const price = toNum(row.Price);
        const total = toNum(row.TotalPrice);
        return {
            description: formatLineItemDescription(str(row, 'Item'), str(row, 'GenerlDes')),
            quantity: row.Quntities != null ? String(row.Quntities) : '',
            itemPrice: Number.isFinite(price) ? price.toFixed(2) : '',
            totalPrice: Number.isFinite(total) ? total.toFixed(2) : '',
        };
    });

    const vatRate = 0.18;
    const rawTotal = items.reduce((sum, i) => sum + (i.totalPrice ? Number(i.totalPrice) : 0), 0);
    const totalWithVat = Math.round(rawTotal * (1 + vatRate));
    const total = Math.round((totalWithVat / (1 + vatRate)) * 100) / 100;
    const vatAmount = Math.round((totalWithVat - total) * 100) / 100;

    const templateBytes = await loadAsset(TEMPLATE_FILE);
    const fontBytes = await loadAsset(FONT_FILE);
    const fontBoldBytes = await loadAsset(FONT_BOLD_FILE);

    const doc = await PDFDocument.load(templateBytes);
    doc.registerFontkit(fontkit);
    const font = await doc.embedFont(fontBytes, { subset: true });
    const fontBold = await doc.embedFont(fontBoldBytes, { subset: true });
    const page = doc.getPages()[0];

    const drawOffsets = [
        [0, 0],
        [0.2, 0],
        [-0.2, 0],
        [0, 0.2],
        [0, -0.2],
    ] as const;

    // מצייר טקסט עברי בסדר ויזואלי תו-אחר-תו. x = הקצה הימני (drawRightString).
    const drawHe = (text: unknown, x: number, y: number, size = 12) => {
        if (text == null || text === '') return;
        const visual = reorderRtl(String(text));
        const chars = Array.from(visual);
        const widths = chars.map((ch) => font.widthOfTextAtSize(ch, size));
        const totalW = widths.reduce((a, b) => a + b, 0);
        const startX = x - totalW;
        for (const [dx, dy] of drawOffsets) {
            let cx = startX + dx;
            chars.forEach((ch, i) => {
                page.drawText(ch, { x: cx, y: y + dy, size, font, color: rgb(0, 0, 0) });
                cx += widths[i];
            });
        }
    };

    /** מספר הקצאה: 17 ראשונות רגיל + 9 אחרונות bold. x = קצה ימני. ספרות LTR. */
    const drawAllocationNumber = (
        part17: string,
        part9: string,
        rightX: number,
        y: number,
        size = 8,
    ) => {
        const chars17 = Array.from(part17);
        const chars9 = Array.from(part9);
        const widths17 = chars17.map((ch) => font.widthOfTextAtSize(ch, size));
        const widths9 = chars9.map((ch) => fontBold.widthOfTextAtSize(ch, size));
        const totalW =
            widths17.reduce((a, b) => a + b, 0) + widths9.reduce((a, b) => a + b, 0);
        const start17 = rightX - totalW;
        const start9 = start17 + widths17.reduce((a, b) => a + b, 0);

        const paint = (
            chars: string[],
            widths: number[],
            startX: number,
            useFont: typeof font,
        ) => {
            for (const [dx, dy] of drawOffsets) {
                let cx = startX + dx;
                chars.forEach((ch, i) => {
                    page.drawText(ch, {
                        x: cx,
                        y: y + dy,
                        size,
                        font: useFont,
                        color: rgb(0, 0, 0),
                    });
                    cx += widths[i];
                });
            }
        };

        if (chars17.length) paint(chars17, widths17, start17, font);
        if (chars9.length) paint(chars9, widths9, start9, fontBold);
    };

    await drawLogo(doc, page, str(client, 'LogoPath'));

    // ---- קואורדינטות בסיס (כמו תעודת משלוח). כוונן דרך /tax-invoice/pdf-test ----
    if (head.InvoiceID != null) drawHe(head.InvoiceID, 167, 735);
    if (str(client, 'ClientName')) drawHe(str(client, 'ClientName'), 330, 713);

    // בלוק "לכבוד": שם לקוח מה-UI (CostomerName) / כתובת / מספר זיהוי. כוונן דרך /tax-invoice/pdf-test.
    if (customerName) drawHe(customerName, 150, 690, 7);
    if (str(head, 'Address')) drawHe(str(head, 'Address'), 330, 690, 9);
    // ח.פ/ע.מ של הלקוח נשמר ב-DepID בפרוצדורת השמירה
    const companyId =
        head.DepID != null && Number(head.DepID) > 0 ? String(head.DepID) : str(head, 'CustomerNum');
    if (companyId) drawHe(companyId, 60, 715, 8);
    if (str(head, 'TypeOfCar')) drawHe(str(head, 'TypeOfCar'), 340, 360, 9);
    if (str(head, 'CarNum')) drawHe(str(head, 'CarNum'), 60, 690, 10);
    if (str(head, 'Kil')) drawHe(str(head, 'Kil'), 200, 360, 10);
    if (str(head, 'PhoneN')) drawHe(str(head, 'PhoneN'), 210, 380, 9);
    if (head.Date != null) drawHe(formatDateLeadingZeros(head.Date), 340, 735, 10);
    if (head.Time != null && head.Time !== '') drawHe(formatTime(head.Time), 186, 337, 10);

    drawHe(total.toFixed(2), 64, 380);
    drawHe('18', 95, 355);
    drawHe(vatAmount.toFixed(2), 64, 357);
    drawHe(totalWithVat.toFixed(2), 64, 334);

    // מספר הקצאה (26 ספרות): 17 רגיל + 9 אחרונות bold.
    const conf17 = str(head, 'ConfirmationNumber').replace(/\s+/g, '');
    const conf9 = str(head, 'ConfirmationNumber9').replace(/\s+/g, '');
    const allocationFallback = str(head, 'AllocationNumber', 'AllocationNum').replace(/\D/g, '');
    if (conf17 || conf9) {
        drawAllocationNumber(conf17, conf9, 145, 760, 8);
    } else if (allocationFallback.length >= 9) {
        drawAllocationNumber(
            allocationFallback.slice(0, -9),
            allocationFallback.slice(-9),
            145,
            760,
            8,
        );
    } else if (allocationFallback) {
        drawHe(allocationFallback, 145, 760, 8);
    } else {
        // ריבוע כיסוי לבן מעל אזור מספר ההקצאה שבתבנית — כוונן מיקום/גודל דרך עמוד הבדיקה.
        const mask = { x: 100, y: 756, width: 120, height: 14 };
        page.drawRectangle({
            x: mask.x,
            y: mask.y,
            width: mask.width,
            height: mask.height,
            color: rgb(1, 1, 1),
        });
    }

    if (str(client, 'InvLable1')) drawHe(str(client, 'InvLable1').slice(0, 77), 375, 315, 7);
    if (str(client, 'InvLable2')) drawHe(str(client, 'InvLable2').slice(0, 77), 375, 300, 7);

    const rowPositions = [642, 619, 595, 570, 545, 520, 497, 472];
    items.slice(0, rowPositions.length).forEach((item, i) => {
        const y = rowPositions[i];
        if (item.description) drawHe(item.description.slice(0, LINE_DESCRIPTION_PDF_MAX), 330, y + 5, 11);
        if (item.quantity) drawHe(item.quantity, 366, y + 5);
        if (item.itemPrice) drawHe(item.itemPrice, 150, y + 5);
        if (item.totalPrice) drawHe(item.totalPrice, 64, y + 5);
    });

    const bytes = await doc.save();
    return { pdf: Buffer.from(bytes), customerName, pancheriaName };
}

/** שולף את נתוני חשבונית המס מה-DB (כותרת, שורות, פרטי פנצריה). */
async function fetchTaxInvoiceData(clientId: number, invoiceId: number): Promise<TaxInvoiceData> {
    const params = [
        { name: 'InvoiceID', type: sql.Int(), value: invoiceId },
        { name: 'ClientID', type: sql.Int(), value: clientId },
    ];

    const headRes = await executeSql(
        `SELECT * FROM [dbo].[CreditInvoiceMainHand] WHERE [InvoiceID] = @InvoiceID AND [ClientID] = @ClientID`,
        params,
    );
    const head = headRes.recordset?.[0] as Row | undefined;
    if (!head) {
        throw new Error(`לא נמצאה חשבונית מס (InvoiceID=${invoiceId}, ClientID=${clientId})`);
    }

    const linesRes = await executeSql(
        `SELECT * FROM [dbo].[CreditInvoiceHand] WHERE [InvoiceID] = @InvoiceID AND [ClientID] = @ClientID ORDER BY [WorkTypeID]`,
        params,
    );
    const lines = (linesRes.recordset ?? []) as Row[];

    const clientRes = await executeSql(
        `SELECT * FROM [dbo].[ClientsList] WHERE [ClientID] = @ClientID`,
        [{ name: 'ClientID', type: sql.Int(), value: clientId }],
    );
    const client = (clientRes.recordset?.[0] ?? {}) as Row;

    return { head, lines, client };
}

/** מייצר PDF של חשבונית מס מתוך ה-DB. */
export async function generateTaxInvoicePdf(
    clientId: number,
    invoiceId: number,
): Promise<GeneratedTaxInvoice> {
    const data = await fetchTaxInvoiceData(clientId, invoiceId);
    return renderTaxInvoicePdf(data);
}

function logoFolderName(value: string): string {
    const v = value.trim();
    if (!v) return '';
    if (/[\\/]/.test(v)) {
        const parts = v.split(/[\\/]/).filter(Boolean);
        return parts.length >= 2 ? parts[parts.length - 2] : parts[parts.length - 1];
    }
    return v;
}

/** מצייר את לוגו הלקוח מתוך public/Logos/<שם>/<קובץ תמונה>. */
async function drawLogo(doc: PDFDocument, page: PDFPage, logoValue: string): Promise<void> {
    const name = logoFolderName(logoValue);
    if (!name) return;
    try {
        const dir = path.join(process.cwd(), 'public', 'Logos', name);
        const files = await fs.readdir(dir);
        const imageFile = files.find((f) => /\.(jpe?g|png)$/i.test(f));
        if (!imageFile) {
            console.warn(`tax-invoice-pdf: לא נמצא קובץ תמונה בתיקיית הלוגו ${dir}`);
            return;
        }
        const bytes = await fs.readFile(path.join(dir, imageFile));
        const image = imageFile.toLowerCase().endsWith('.png')
            ? await doc.embedPng(bytes)
            : await doc.embedJpg(bytes);
        page.drawImage(image, { x: 212, y: 750, width: 300, height: 80 });
    } catch (e) {
        console.warn('tax-invoice-pdf: logo skipped:', e instanceof Error ? e.message : e);
    }
}

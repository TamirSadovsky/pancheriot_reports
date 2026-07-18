import { promises as fs } from 'fs';
import path from 'path';
import { PDFDocument, PDFFont, PDFPage, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import bidiFactory from 'bidi-js';
import sql from 'mssql';
import { executeSql } from './db';

const bidi = bidiFactory();

/** תיקיית נכסי ה-PDF: template.pdf + פונט עברי. ניתן לשנות דרך .env */
function assetsDir(): string {
    return process.env.DELIVERY_PDF_ASSETS_DIR?.trim() || path.join(process.cwd(), 'pdf-assets');
}

const TEMPLATE_FILE = 'template.pdf';
const FONT_FILE = 'NotoSansHebrew-Regular.ttf';

/** סידור מחרוזת לסדר ויזואלי (RTL) — מקביל ל-arabic_reshaper + bidi בפייתון */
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

/** מחזיר שעה בפורמט HH:MM. עמודת Time עשויה לחזור כאובייקט Date מ-mssql. */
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

async function fetchDeliveryData(clientId: number, shipmentId: number) {
    const params = [
        { name: 'ShipmentID', type: sql.Int(), value: shipmentId },
        { name: 'ClientID', type: sql.Int(), value: clientId },
    ];

    const headRes = await executeSql(
        `SELECT * FROM [dbo].[MarketingMainHand] WHERE [ShipmentID] = @ShipmentID AND [ClientID] = @ClientID`,
        params,
    );
    const head = headRes.recordset?.[0] as Row | undefined;
    if (!head) {
        throw new Error(`לא נמצאה תעודת משלוח (ShipmentID=${shipmentId}, ClientID=${clientId})`);
    }

    const linesRes = await executeSql(
        `SELECT * FROM [dbo].[MarketingHand] WHERE [ShipmentID] = @ShipmentID AND [ClientID] = @ClientID ORDER BY [WorkTypeID]`,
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

export type GeneratedDelivery = {
    pdf: Buffer;
    customerName: string;
    pancheriaName: string;
};

/** נתוני תעודת משלוח לציור על ה-template (אמיתי מה-DB או mock לבדיקות). */
export type DeliveryData = {
    head: Row;
    lines: Row[];
    client: Row;
};

export type RenderDeliveryPdfOptions = {
    /** קובץ תבנית בתוך pdf-assets (ברירת מחדל: template.pdf לתעודת משלוח). */
    templateFile?: string;
    /**
     * חשבונית רגילה: מציירים מספר הקצאה מ-ConfirmationNumber(+9),
     * או מכסים את אזור "מספר הקצאה" בתבנית אם אין מספר (למשל מתחת ל-5,000 ₪).
     */
    drawAllocation?: boolean;
};

/**
 * מייצר PDF של תעודת משלוח בתוך אפליקציית Next (ללא worker חיצוני).
 * שולף את הנתונים מה-DB ומצייר אותם על ה-template.
 */
export async function generateDeliveryPdf(
    clientId: number,
    shipmentId: number,
): Promise<GeneratedDelivery> {
    const data = await fetchDeliveryData(clientId, shipmentId);
    return renderDeliveryPdf(data);
}

/**
 * מצייר את נתוני תעודת המשלוח על גבי pdf-assets/template.pdf.
 * מקבל את הנתונים ישירות — מאפשר גם בדיקות עם נתוני mock ללא גישה ל-DB.
 */
export async function renderDeliveryPdf(
    data: DeliveryData,
    options?: RenderDeliveryPdfOptions,
): Promise<GeneratedDelivery> {
    const { head, lines, client } = data;
    const templateFile = options?.templateFile ?? TEMPLATE_FILE;
    const drawAllocation = options?.drawAllocation === true;

    const customerName = str(head, 'CostomerName', 'CustomerName') || 'לקוח';
    const pancheriaName = str(client, 'ClientName') || 'פנצריה';

    const items = lines.map((row) => {
        const price = toNum(row.Price);
        const total = toNum(row.TotalPrice);
        return {
            description: str(row, 'GenerlDes', 'Item'),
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

    const templateBytes = await loadAsset(templateFile);
    const fontBytes = await loadAsset(FONT_FILE);

    const doc = await PDFDocument.load(templateBytes);
    doc.registerFontkit(fontkit);
    const font = await doc.embedFont(fontBytes, { subset: true });
    const page = doc.getPages()[0];

    // מצייר טקסט עברי בסדר ויזואלי תו-אחר-תו כדי שמציג ה-PDF לא יחיל bidi נוסף.
    // x = הקצה הימני (כמו drawRightString בפייתון).
    const drawHe = (text: unknown, x: number, y: number, size = 12) => {
        if (text == null || text === '') return;
        const visual = reorderRtl(String(text));
        const chars = Array.from(visual);
        const widths = chars.map((ch) => font.widthOfTextAtSize(ch, size));
        const totalW = widths.reduce((a, b) => a + b, 0);
        const startX = x - totalW;
        // אפקט "מודגש" כמו בפייתון — ציור עם הסטות קטנות
        for (const [dx, dy] of [
            [0, 0],
            [0.2, 0],
            [-0.2, 0],
            [0, 0.2],
            [0, -0.2],
        ] as const) {
            let cx = startX + dx;
            chars.forEach((ch, i) => {
                page.drawText(ch, { x: cx, y: y + dy, size, font, color: rgb(0, 0, 0) });
                cx += widths[i];
            });
        }
    };

    await drawLogo(doc, page, str(client, 'LogoPath'));

    // ---- אותן קואורדינטות כמו בקוד הפייתון ----
    if (head.ShipmentID != null) drawHe(head.ShipmentID, 167, 735);
    if (str(client, 'ClientName')) drawHe(str(client, 'ClientName'), 320, 710);
    if (str(head, 'TypeOfCar')) drawHe(str(head, 'TypeOfCar'), 258, 689, 8);
    if (str(head, 'CarNum')) drawHe(str(head, 'CarNum'), 333, 688, 10);
    if (str(head, 'Kil')) drawHe(str(head, 'Kil'), 45, 688, 10);
    if (str(head, 'PhoneN')) drawHe(str(head, 'PhoneN'), 345, 320, 9);
    if (head.Date != null) drawHe(formatDateLeadingZeros(head.Date), 300, 343, 10);

    drawHe(total.toFixed(2), 64, 376);
    drawHe('18', 95, 355);
    drawHe(vatAmount.toFixed(2), 64, 353);
    drawHe(totalWithVat.toFixed(2), 64, 330);

    if (head.Time != null && head.Time !== '') drawHe(formatTime(head.Time), 340, 343, 10);
    if (str(client, 'InvLable1')) drawHe(str(client, 'InvLable1').slice(0, 77), 345, 380, 6);
    if (str(client, 'InvLable2')) drawHe(str(client, 'InvLable2').slice(0, 77), 345, 370, 6);

    if (drawAllocation) {
        // מספר הקצאה (26 ספרות): 17 ב-ConfirmationNumber + 9 ב-ConfirmationNumber9.
        // מתחת ל-5,000 ₪ אין מספר — מכסים את הכיתוב הקבוע שבתבנית.
        const conf17 = str(head, 'ConfirmationNumber').replace(/\s+/g, '');
        const conf9 = str(head, 'ConfirmationNumber9').replace(/\s+/g, '');
        const allocation =
            conf17 || conf9
                ? `${conf17}${conf9}`
                : str(head, 'AllocationNumber', 'AllocationNum');
        if (allocation) {
            drawHe(allocation, 145, 760, 8);
        } else {
            const mask = { x: 100, y: 756, width: 120, height: 14 };
            page.drawRectangle({
                x: mask.x,
                y: mask.y,
                width: mask.width,
                height: mask.height,
                color: rgb(1, 1, 1),
            });
        }
    }

    const rowPositions = [642, 619, 595, 570, 545, 520, 497, 472];
    items.slice(0, rowPositions.length).forEach((item, i) => {
        const y = rowPositions[i];
        if (item.description) drawHe(item.description.slice(0, 34), 330, y, 11);
        if (item.quantity) drawHe(item.quantity, 366, y);
        if (item.itemPrice) drawHe(item.itemPrice, 150, y);
        if (item.totalPrice) drawHe(item.totalPrice, 64, y);
    });

    const bytes = await doc.save();
    return { pdf: Buffer.from(bytes), customerName, pancheriaName };
}

/**
 * מחזיר את שם תיקיית הלוגו מתוך הערך שב-LogoPath.
 * תומך גם בשם בלבד (למשל "Test") וגם בנתיב מלא ישן (C:\Logos\Test\Logo2.jpg -> "Test").
 */
function logoFolderName(value: string): string {
    const v = value.trim();
    if (!v) return '';
    if (/[\\/]/.test(v)) {
        const parts = v.split(/[\\/]/).filter(Boolean);
        // הקובץ נמצא בתיקיית הלקוח -> שם התיקייה הוא האיבר שלפני שם הקובץ
        return parts.length >= 2 ? parts[parts.length - 2] : parts[parts.length - 1];
    }
    return v;
}

/**
 * מצייר את לוגו הלקוח. הלוגואים מאוחסנים תחת public/Logos/<שם>/<קובץ תמונה>.
 * ב-LogoPath נשמר רק שם התיקייה (שם הלקוח), והפונקציה מאתרת את קובץ התמונה שבתוכה.
 */
async function drawLogo(doc: PDFDocument, page: PDFPage, logoValue: string): Promise<void> {
    const name = logoFolderName(logoValue);
    if (!name) return;
    try {
        const dir = path.join(process.cwd(), 'public', 'Logos', name);
        const files = await fs.readdir(dir);
        const imageFile = files.find((f) => /\.(jpe?g|png)$/i.test(f));
        if (!imageFile) {
            console.warn(`delivery-pdf: לא נמצא קובץ תמונה בתיקיית הלוגו ${dir}`);
            return;
        }
        const bytes = await fs.readFile(path.join(dir, imageFile));
        const image = imageFile.toLowerCase().endsWith('.png')
            ? await doc.embedPng(bytes)
            : await doc.embedJpg(bytes);
        page.drawImage(image, { x: 138, y: 750, width: 260, height: 90 });
    } catch (e) {
        console.warn('delivery-pdf: logo skipped:', e instanceof Error ? e.message : e);
    }
}

// שמירה על type-check לפונט (לא בשימוש חיצוני)
export type { PDFFont };

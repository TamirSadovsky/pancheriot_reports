import { promises as fs } from 'fs';
import path from 'path';
import { PDFDocument, PDFPage, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import bidiFactory from 'bidi-js';
import sql from 'mssql';
import { executeSql } from './db';
import { formatLineItemDescription, LINE_DESCRIPTION_PDF_MAX } from './pdf-line-description';

const bidi = bidiFactory();

/** תיקיית נכסי ה-PDF. ניתן לשנות דרך .env */
function assetsDir(): string {
    return process.env.DELIVERY_PDF_ASSETS_DIR?.trim() || path.join(process.cwd(), 'pdf-assets');
}

/** תבנית חשבונית רגילה (מס/קבלה) — נפרדת מחשבונית מס. */
const TEMPLATE_FILE = 'invoice-template.pdf';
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
        const text = String(value).trim();
        // YYYY-MM-DD (מ־input type=date) — פרסור מקומי בלי הזזת timezone
        const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (iso) {
            d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
        } else {
            // DD.MM.YYYY או DD/MM/YYYY
            const dmy = text.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})/);
            if (dmy) {
                d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
            } else {
                const parsed = new Date(text);
                if (!Number.isNaN(parsed.getTime())) d = parsed;
            }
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

export type GeneratedInvoice = {
    pdf: Buffer;
    customerName: string;
    pancheriaName: string;
};

/** נתוני חשבונית רגילה לציור על invoice-template.pdf. */
export type InvoicePdfData = {
    head: Row;
    lines: Row[];
    client: Row;
    /**
     * צורות תשלום לסימון בעיגול על התבנית (ניתן כמה).
     * PaymentType: 1=מזומן, 2=צ'ק, 3=אשראי, 4=העברה (אין תווית בתבנית).
     */
    paymentTypes?: number[];
    /** פרטי תשלום למילוי תיבות בתבנית (אשראי / צ'ק). */
    paymentDetails?: {
        /** טקסט בתיבת האשראי (למשל 4 ספרות אחרונות / שם כרטיס) */
        creditText?: string;
        /** מספר תשלומים באשראי (NumPayCredit) */
        numPayCredit?: string;
        /** מספר בנק */
        bank?: string;
        /** מספר צ'ק */
        checkNum?: string;
        /** ז.פ / תאריך פרעון */
        zp?: string;
    };
};

/** PaymentType כפי שנשמר ב-PaymentsHand / constants.ts */
export const INVOICE_PDF_PAYMENT_TYPE = {
    CASH: 1,
    CHECK: 2,
    CREDIT: 3,
    BANK_TRANSFER: 4,
} as const;

/**
 * מיקומי עיגול צורות תשלום על invoice-template.pdf (מרכז האליפסה).
 * לכל סוג תשלום יכולים להיות כמה עיגולים (תווית + פרטים).
 * כוונן דרך /invoice/pdf-test?pay=cash,credit,check
 */
type PaymentCircle = { cx: number; cy: number; rx: number; ry: number };

const PAYMENT_CIRCLES: Record<'cash' | 'credit' | 'check', PaymentCircle[]> = {
    // במזומן — ימין בשורת התשלום
    cash: [{ cx: 358, cy: 403, rx: 20, ry: 10 }],
    // בכרטיס אשראי — רק על התווית
    credit: [{ cx: 280, cy: 403, rx: 35, ry: 10 }],
    // צ'ק — רק על התווית
    check: [{ cx: 355, cy: 375, rx: 14, ry: 10 }],
};

/** מיקומי טקסט בתיבות פרטי תשלום (x = קצה ימני של הטקסט). */
const PAYMENT_FIELD_POS = {
    creditText: { x: 215, y: 394, size: 9 },
    /** מספר תשלומים — ליד תיבת האשראי */
    numPayCredit: { x: 138, y: 394, size: 9 },
    /** מספר צ'ק — בין תווית צ'ק לבנק */
    checkNum: { x: 334, y: 369, size: 7 },
    bank: { x: 260, y: 369, size: 9 },
    zp: { x: 175, y: 369, size: 9 },
} as const;

/**
 * מצייר חשבונית רגילה על pdf-assets/invoice-template.pdf.
 * הקואורדינטות כאן ייעודיות לחשבונית רגילה בלבד — לא משפיעות על חשבונית מס.
 * כוונון: /invoice/pdf-test
 */
export async function renderInvoicePdf(data: InvoicePdfData): Promise<GeneratedInvoice> {
    const { head, lines, client } = data;
    const paymentTypes = new Set(
        (data.paymentTypes ?? [])
            .map((t) => Number(t))
            .filter((t) => Number.isFinite(t) && t > 0),
    );
    const paymentDetails = data.paymentDetails ?? {};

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

    // ---- קואורדינטות ייעודיות לחשבונית רגילה (invoice-template.pdf) ----
    // נקודת התחלה — כוונן דרך /invoice/pdf-test (לא דרך tax-invoice-pdf.ts)
    if (head.InvoiceID != null) drawHe(head.InvoiceID, 130, 735);
    // שם לקוח — מה-UI (CostomerName בכותרת), לא ClientName מ-ClientsList
    if (customerName) drawHe(customerName, 270, 713);
    // not needed according to Avi
    //if (customerName) drawHe(customerName, 150, 690, 7);
    // not needed according to Avi
    //if (str(head, 'Address')) drawHe(str(head, 'Address'), 330, 690, 9);
    const companyId =
        head.DepID != null && Number(head.DepID) > 0 ? String(head.DepID) : str(head, 'CustomerNum');
    if (companyId) drawHe(companyId, 60, 715, 8);
    if (str(head, 'TypeOfCar')) drawHe(str(head, 'TypeOfCar'), 200, 690, 9);
    if (str(head, 'CarNum')) drawHe(str(head, 'CarNum'), 315, 690, 10);
    if (str(head, 'Kil')) drawHe(str(head, 'Kil'), 50, 690, 10);
    if (str(head, 'PhoneN')) drawHe(str(head, 'PhoneN'), 170, 420, 9);
    // הערות — כוונן מול תיבת "הערות" בתבנית
    if (str(head, 'Notes', 'Remark', 'Remarks')) {
        drawHe(str(head, 'Notes', 'Remark', 'Remarks').slice(0, 40), 330, 420, 9);
    }
    if (head.Date != null) drawHe(formatDateLeadingZeros(head.Date), 337, 300, 10);
    if (head.Time != null && head.Time !== '') drawHe(formatTime(head.Time), 260, 300, 10);

    drawHe(total.toFixed(2), 64, 420);
    drawHe('18', 85, 395);
    drawHe(vatAmount.toFixed(2), 64, 395);
    drawHe(totalWithVat.toFixed(2), 64, 370);

    // ---- סימון צורות תשלום (עיגול; ניתן כמה לכל סוג) ----
    const circlePayment = (key: keyof typeof PAYMENT_CIRCLES) => {
        for (const c of PAYMENT_CIRCLES[key]) {
            page.drawEllipse({
                x: c.cx,
                y: c.cy,
                xScale: c.rx,
                yScale: c.ry,
                borderWidth: 1.5,
                borderColor: rgb(0, 0, 0),
            });
        }
    };
    if (paymentTypes.has(INVOICE_PDF_PAYMENT_TYPE.CASH)) circlePayment('cash');
    if (paymentTypes.has(INVOICE_PDF_PAYMENT_TYPE.CREDIT)) circlePayment('credit');
    if (paymentTypes.has(INVOICE_PDF_PAYMENT_TYPE.CHECK)) circlePayment('check');

    // מילוי תיבות פרטי תשלום
    if (paymentTypes.has(INVOICE_PDF_PAYMENT_TYPE.CREDIT)) {
        if (paymentDetails.creditText) {
            const p = PAYMENT_FIELD_POS.creditText;
            drawHe(paymentDetails.creditText, p.x, p.y, p.size);
        }
        if (paymentDetails.numPayCredit) {
            const p = PAYMENT_FIELD_POS.numPayCredit;
            drawHe(paymentDetails.numPayCredit, p.x, p.y, p.size);
        }
    }
    if (paymentTypes.has(INVOICE_PDF_PAYMENT_TYPE.CHECK)) {
        if (paymentDetails.checkNum) {
            const p = PAYMENT_FIELD_POS.checkNum;
            drawHe(paymentDetails.checkNum, p.x, p.y, p.size);
        }
        if (paymentDetails.bank) {
            const p = PAYMENT_FIELD_POS.bank;
            drawHe(paymentDetails.bank, p.x, p.y, p.size);
        }
        if (paymentDetails.zp) {
            const p = PAYMENT_FIELD_POS.zp;
            drawHe(formatDateLeadingZeros(paymentDetails.zp) || paymentDetails.zp, p.x, p.y, p.size);
        }
    }

    const conf17 = str(head, 'ConfirmationNumber').replace(/\s+/g, '');
    const conf9 = str(head, 'ConfirmationNumber9').replace(/\s+/g, '');
    const allocationFallback = str(head, 'AllocationNumber', 'AllocationNum').replace(/\D/g, '');
    if (conf17 || conf9) {
        // 17 רגיל + 9 אחרונות bold
        drawAllocationNumber(conf17, conf9, 130, 752, 8);
    } else if (allocationFallback.length >= 9) {
        drawAllocationNumber(
            allocationFallback.slice(0, -9),
            allocationFallback.slice(-9),
            130,
            752,
            8,
        );
    } else if (allocationFallback) {
        drawHe(allocationFallback, 130, 752, 8);
    } else {
        const mask = { x: 100, y: 750, width: 120, height: 15 };
        page.drawRectangle({
            x: mask.x,
            y: mask.y,
            width: mask.width,
            height: mask.height,
            color: rgb(1, 1, 1),
        });
    }

    if (str(client, 'InvLable1')) drawHe(str(client, 'InvLable1').slice(0, 77), 375, 350, 7);
    if (str(client, 'InvLable2')) drawHe(str(client, 'InvLable2').slice(0, 77), 375, 330, 7);

    const rowPositions = [642, 619, 595, 570, 545, 520, 497, 472];
    items.slice(0, rowPositions.length).forEach((item, i) => {
        const y = rowPositions[i];
        if (item.description) drawHe(item.description.slice(0, LINE_DESCRIPTION_PDF_MAX), 330, y, 11);
        if (item.quantity) drawHe(item.quantity, 366, y);
        if (item.itemPrice) drawHe(item.itemPrice, 150, y);
        if (item.totalPrice) drawHe(item.totalPrice, 64, y);
    });

    const bytes = await doc.save();
    return { pdf: Buffer.from(bytes), customerName, pancheriaName };
}

async function fetchInvoiceData(clientId: number, invoiceId: number): Promise<InvoicePdfData> {
    const params = [
        { name: 'InvoiceID', type: sql.Int(), value: invoiceId },
        { name: 'ClientID', type: sql.Int(), value: clientId },
    ];

    const headRes = await executeSql(
        `SELECT * FROM [dbo].[InvoiceMainHand] WHERE [InvoiceID] = @InvoiceID AND [ClientID] = @ClientID`,
        params,
    );
    const head = headRes.recordset?.[0] as Row | undefined;
    if (!head) {
        throw new Error(`לא נמצאה חשבונית (InvoiceID=${invoiceId}, ClientID=${clientId})`);
    }
    if (head.InvoiceID == null || head.InvoiceID === '') {
        head.InvoiceID = invoiceId;
    }

    const linesRes = await executeSql(
        `SELECT * FROM [dbo].[InvoiceResiptHand] WHERE [InvoiceID] = @InvoiceID AND [ClientID] = @ClientID ORDER BY [WorkTypeID]`,
        params,
    );
    const lines = (linesRes.recordset ?? []) as Row[];

    const clientRes = await executeSql(
        `SELECT * FROM [dbo].[ClientsList] WHERE [ClientID] = @ClientID`,
        [{ name: 'ClientID', type: sql.Int(), value: clientId }],
    );
    const client = (clientRes.recordset?.[0] ?? {}) as Row;

    let paymentTypes: number[] = [];
    const paymentDetails: NonNullable<InvoicePdfData['paymentDetails']> = {};
    try {
        const payRes = await executeSql(
            `SELECT [PaymentType], [BankID], [ZP], [CreditCardName], [CredId], [CheckNum], [NumPayCredit]
             FROM [dbo].[PaymentsHand]
             WHERE [ClientID] = @ClientID AND [InvoiceID] = @InvoiceID`,
            params,
        );
        const payRows = (payRes.recordset ?? []) as Row[];
        paymentTypes = [
            ...new Set(
                payRows
                    .map((r) => Number(r.PaymentType))
                    .filter((t) => Number.isFinite(t) && t > 0),
            ),
        ];

        const creditRow = payRows.find(
            (r) => Number(r.PaymentType) === INVOICE_PDF_PAYMENT_TYPE.CREDIT,
        );
        if (creditRow) {
            const cardName = str(creditRow, 'CreditCardName');
            const credId = str(creditRow, 'CredId');
            const last4 = credId.replace(/\D/g, '').slice(-4);
            paymentDetails.creditText = [cardName, last4].filter(Boolean).join(' ') || undefined;
            const nPay = toNum(creditRow.NumPayCredit);
            if (Number.isFinite(nPay) && nPay > 0) {
                paymentDetails.numPayCredit = String(Math.round(nPay));
            }
        }

        const checkRow = payRows.find(
            (r) => Number(r.PaymentType) === INVOICE_PDF_PAYMENT_TYPE.CHECK,
        );
        if (checkRow) {
            const bankId = checkRow.BankID != null && Number(checkRow.BankID) > 0
                ? String(checkRow.BankID)
                : '';
            if (bankId) paymentDetails.bank = bankId;
            const checkNum = toNum(checkRow.CheckNum);
            if (Number.isFinite(checkNum) && checkNum > 0) {
                paymentDetails.checkNum = String(Math.round(checkNum));
            }
            // ZP עלול להגיע כ-Date מה-DB — תמיד לפורמט DD.MM.YYYY
            const zpFormatted = formatDateLeadingZeros(checkRow.ZP ?? checkRow.Zp);
            if (zpFormatted) paymentDetails.zp = zpFormatted;
        }
    } catch (e) {
        console.warn(
            'invoice-pdf: PaymentsHand lookup skipped:',
            e instanceof Error ? e.message : e,
        );
    }

    // fallback לדגלים בכותרת החשבונית (אם קיימים)
    if (paymentTypes.length === 0) {
        if (head.Cash) paymentTypes.push(INVOICE_PDF_PAYMENT_TYPE.CASH);
        if (head.Credit || head.CreditCard) paymentTypes.push(INVOICE_PDF_PAYMENT_TYPE.CREDIT);
        if (head.Check) paymentTypes.push(INVOICE_PDF_PAYMENT_TYPE.CHECK);
    }

    return { head, lines, client, paymentTypes, paymentDetails };
}

/** מייצר PDF של חשבונית רגילה מתוך ה-DB. */
export async function generateInvoicePdf(
    clientId: number,
    invoiceId: number,
): Promise<GeneratedInvoice> {
    const data = await fetchInvoiceData(clientId, invoiceId);
    return renderInvoicePdf(data);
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

async function drawLogo(doc: PDFDocument, page: PDFPage, logoValue: string): Promise<void> {
    const name = logoFolderName(logoValue);
    if (!name) return;
    try {
        const dir = path.join(process.cwd(), 'public', 'Logos', name);
        const files = await fs.readdir(dir);
        const imageFile = files.find((f) => /\.(jpe?g|png)$/i.test(f));
        if (!imageFile) {
            console.warn(`invoice-pdf: לא נמצא קובץ תמונה בתיקיית הלוגו ${dir}`);
            return;
        }
        const bytes = await fs.readFile(path.join(dir, imageFile));
        const image = imageFile.toLowerCase().endsWith('.png')
            ? await doc.embedPng(bytes)
            : await doc.embedJpg(bytes);
        page.drawImage(image, { x: 212, y: 750, width: 300, height: 80 });
    } catch (e) {
        console.warn('invoice-pdf: logo skipped:', e instanceof Error ? e.message : e);
    }
}

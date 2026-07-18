/**
 * קבלת מספר הקצאה מרשות המיסים דרך Soft-Talk.
 * URL מגיע מ-.env (כרגע סנדבוקס); הטוקן מ-ClientsList לפי ClientID.
 */

export const INVOICE_TYPE = {
    /** חשבונית / קבלה */
    RECEIPT: 320,
    /** חשבונית מס חיוב */
    TAX_DEBIT: 305,
    /** חשבונית מס זיכוי */
    TAX_CREDIT: 330,
    /** חשבונית ריכוז */
    CONCENTRATION: 310,
} as const;

export type SoftTalkInvoiceType = (typeof INVOICE_TYPE)[keyof typeof INVOICE_TYPE];

/** מספר תוכנת החשבוניות שלנו — קבוע לפי דרישת Soft-Talk. */
export const ACCOUNTING_SOFTWARE_NUMBER = 235602;

const VAT_RATE = 0.18;

export type AllocationAmounts = {
    /** סכום לפני מע"מ */
    paymentAmount: number;
    /** סכום המע"מ */
    vatAmount: number;
    /** סכום כולל מע"מ (גם Amount_Before_Discount כש-Discount=0) */
    paymentAmountIncludingVat: number;
};

/** מחשב סכומים לבקשת הקצאה. סכום השורות = לפני מע"מ (כמו בציור ה-PDF). */
export function calcAllocationAmounts(linesNetTotal: number): AllocationAmounts {
    const paymentAmount = Math.round(linesNetTotal * 100) / 100;
    const vatAmount = Math.round(linesNetTotal * VAT_RATE * 100) / 100;
    const paymentAmountIncludingVat = Math.round((paymentAmount + vatAmount) * 100) / 100;
    return { paymentAmount, vatAmount, paymentAmountIncludingVat };
}

export type AllocationRequestBody = {
    Invoice_ID: string;
    Invoice_Type: SoftTalkInvoiceType;
    Vat_Number: number;
    Invoice_Reference_Number: string;
    Customer_VAT_Number: number;
    Customer_Name: string;
    Invoice_Date: string;
    Invoice_Issuance_Date: string;
    Accounting_Software_Number: number;
    Amount_Before_Discount: number;
    Discount: number;
    Payment_Amount: number;
    VAT_Amount: number;
    Payment_Amount_Including_VAT: number;
};

export type AllocationSplit = {
    /** 17 ספרות ראשונות → ConfirmationNumber */
    confirmationNumber: string;
    /** 9 ספרות אחרונות → ConfirmationNumber9 */
    confirmationNumber9: string;
    /** המספר המלא (26 ספרות) */
    full: string;
};

export type RequestAllocationParams = {
    token: string;
    invoiceId: number;
    invoiceType: SoftTalkInvoiceType;
    /** ח.פ של מפיק החשבונית (ClientsList.CompID) */
    issuerVatNumber: number;
    /** ח.פ של הלקוח הסופי (DepID) */
    customerVatNumber: number;
    customerName: string;
    /** YYYY-MM-DD */
    invoiceDate: string;
    linesNetTotal: number;
};

function approvalUrl(): string {
    const url = process.env.INVOICE_APPROVAL_URL?.trim();
    if (!url) {
        throw new Error('חסר INVOICE_APPROVAL_URL ב-.env');
    }
    return url;
}

function accountingSoftwareNumber(): number {
    const raw = process.env.INVOICE_ACCOUNTING_SOFTWARE_NUMBER?.trim();
    if (!raw) return ACCOUNTING_SOFTWARE_NUMBER;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : ACCOUNTING_SOFTWARE_NUMBER;
}

/** מחלץ רצף של 26 ספרות מתשובת ה-API (שדה ידוע או מתוך הטקסט). */
export function extractAllocationDigits(payload: unknown): string | null {
    const tryDigits = (v: unknown): string | null => {
        if (v == null) return null;
        const digits = String(v).replace(/\D/g, '');
        if (digits.length === 26) return digits;
        const m = String(v).match(/\d{26}/);
        return m ? m[0] : null;
    };

    const direct = tryDigits(payload);
    if (direct) return direct;

    if (payload && typeof payload === 'object') {
        const obj = payload as Record<string, unknown>;
        const preferredKeys = [
            'Confirmation_Number',
            'confirmation_number',
            'ConfirmationNumber',
            'Allocation_Number',
            'allocation_number',
            'AllocationNumber',
            'confirmationNumber',
            'number',
            'Number',
            'data',
            'result',
            'Result',
        ];
        for (const key of preferredKeys) {
            if (!(key in obj)) continue;
            const nested = extractAllocationDigits(obj[key]);
            if (nested) return nested;
        }
        for (const v of Object.values(obj)) {
            const nested = extractAllocationDigits(v);
            if (nested) return nested;
        }
    }

    return null;
}

export function splitAllocationNumber(full26: string): AllocationSplit {
    const digits = full26.replace(/\D/g, '');
    if (digits.length !== 26) {
        throw new Error(`מספר הקצאה חייב להיות 26 ספרות (התקבל: ${digits.length})`);
    }
    return {
        confirmationNumber: digits.slice(0, 17),
        confirmationNumber9: digits.slice(17, 26),
        full: digits,
    };
}

/**
 * קורא ל-Soft-Talk ומחזיר פיצול של מספר ההקצאה ל-17+9.
 * לא שומר ל-DB — רק קריאת ה-API.
 */
export async function requestAllocationNumber(
    params: RequestAllocationParams,
): Promise<AllocationSplit> {
    const token = params.token.trim();
    if (!token) {
        throw new Error('חסר טוקן הקצאה ללקוח (ClientsList.Token)');
    }

    const amounts = calcAllocationAmounts(params.linesNetTotal);
    const invoiceIdStr = String(params.invoiceId);

    const body: AllocationRequestBody = {
        Invoice_ID: invoiceIdStr,
        Invoice_Type: params.invoiceType,
        Vat_Number: params.issuerVatNumber,
        Invoice_Reference_Number: invoiceIdStr,
        Customer_VAT_Number: params.customerVatNumber || 0,
        Customer_Name: params.customerName || '',
        Invoice_Date: params.invoiceDate,
        Invoice_Issuance_Date: params.invoiceDate,
        Accounting_Software_Number: accountingSoftwareNumber(),
        Amount_Before_Discount: amounts.paymentAmountIncludingVat,
        Discount: 0,
        Payment_Amount: amounts.paymentAmount,
        VAT_Amount: amounts.vatAmount,
        Payment_Amount_Including_VAT: amounts.paymentAmountIncludingVat,
    };

    const url = approvalUrl();
    console.log('[Soft-Talk] request', {
        url,
        tokenLen: token.length,
        tokenPreview: `${token.slice(0, 20)}…`,
        body,
    });

    const res = await fetch(url, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            'User-Agent': 'Firefox 3.6.4',
        },
        body: JSON.stringify(body),
    });

    const rawText = await res.text();
    console.log('[Soft-Talk] response', {
        status: res.status,
        ok: res.ok,
        body: rawText.slice(0, 500),
    });

    let parsed: unknown = rawText;
    try {
        parsed = JSON.parse(rawText);
    } catch {
        // תשובה כטקסט גולמי — ננסה לחלץ 26 ספרות
    }

    if (!res.ok) {
        const snippet = rawText.slice(0, 300);
        throw new Error(`בקשת מספר הקצאה נכשלה (${res.status}): ${snippet}`);
    }

    const digits = extractAllocationDigits(parsed);
    if (!digits) {
        throw new Error(`לא נמצא מספר הקצאה (26 ספרות) בתשובה: ${rawText.slice(0, 300)}`);
    }

    return splitAllocationNumber(digits);
}

/** ערך טקסט ראשון לא ריק מרשומת לקוח */
export function contactStr(row: Record<string, unknown> | null, ...keys: string[]): string {
    if (!row) return '';
    for (const k of keys) {
        const v = row[k];
        if (v != null && String(v).trim() !== '') return String(v).trim();
    }
    return '';
}

/** טלפון לשליחה — CellPhone קודם, אחר כך Phone1 / Phone2 */
export function customerPhoneFromRow(row: Record<string, unknown> | null): string {
    return contactStr(row, 'CellPhone', 'Phone1', 'Phone2', 'ContactPersonPhone');
}

/** מייל מטבלת לקוחות — העמודה ב-SQL היא [e-mail] */
export function customerEmailFromRow(row: Record<string, unknown> | null): string {
    return contactStr(row, 'e-mail', 'Email', 'email', 'EMail');
}

/**
 * פורמט מספר ל-WhatsApp Cloud API. המספרים ב-DB נשמרים בלי 972 (לרוב עם 0 מוביל),
 * לכן תמיד מוסיפים קידומת 972: מסירים תווים שאינם ספרות, משאירים אם כבר מתחיל ב-972,
 * מורידים 0 מוביל, ובכל מקרה אחר מוסיפים 972.
 */
export function normalizeWhatsAppPhone(raw: string): string {
    const digits = (raw ?? '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('972')) return digits;
    if (digits.startsWith('0')) return `972${digits.slice(1)}`;
    return `972${digits}`;
}

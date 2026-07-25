import type { InvoicePdfData } from './invoice-pdf';

/**
 * נתוני mock לפי חשבונית אמיתית 7005 (invoice_7005-1.pdf) —
 * לייצוב קואורדינטות ב-/invoice/pdf-test.
 *
 * paymentTypes: 1=מזומן, 2=צ'ק, 3=אשראי
 * ברירת מחדל: אשראי + צ'ק (כמו במסמך המקור).
 */
export function getMockInvoiceData(paymentTypes: number[] = [2, 3]): InvoicePdfData {
    const head: Record<string, unknown> = {
        InvoiceID: 7005,
        CostomerName: 'מוטי צמיגים',
        Address: '',
        DepID: 0,
        TypeOfCar: 'סוזוקי',
        CarNum: '2077731',
        Kil: '125000',
        PhoneN: '052-3344556',
        Notes: 'החלק יגיע באיחור',
        Date: new Date('2025-03-09T13:53:00'),
        Time: new Date('2025-03-09T13:53:00'),
        // מספר הקצאה לדוגמה (26 ספרות) — לכיבוי: סמנו "ללא מספר הקצאה" ב-pdf-test
        ConfirmationNumber: '12345678901234567',
        ConfirmationNumber9: '890123456',
    };

    // שורות כמו בחשבונית 7005: ס"ה 6450 → מע"מ 1161 → סה"כ 7611
    const lines: Record<string, unknown>[] = [
        {
            Item: 'ראן פלאט מקורי',
            GenerlDes: '',
            Quntities: 4,
            Price: 1500,
            TotalPrice: 6000,
            WorkTypeID: 1,
        },
        {
            Item: 'חילוץ',
            GenerlDes: 'באר שבע',
            Quntities: 1,
            Price: 450,
            TotalPrice: 450,
            WorkTypeID: 2,
        },
    ];

    const client: Record<string, unknown> = {
        ClientName: 'מוטי צמיגים',
        LogoPath: 'Test',
        InvLable1: 'נהג זכור ! יש להדק אומי הגלגלים במהלך הנסיעה הראשונה לאחר 50 ק"מ',
        InvLable2: 'האחריות לצמיגים ניתנת ע"י היצרן בלבד',
    };

    const types = new Set(paymentTypes);
    const paymentDetails: NonNullable<InvoicePdfData['paymentDetails']> = {};
    if (types.has(3)) {
        // תיבת אשראי בחשבונית 7005 + מספר תשלומים
        paymentDetails.creditText = 'ויזה כ.א.ל';
        paymentDetails.numPayCredit = '3';
    }
    if (types.has(2)) {
        // צ'ק בחשבונית 7005: מס' צ'ק + בנק + ז.פ
        paymentDetails.checkNum = '5000173';
        paymentDetails.bank = '10';
        paymentDetails.zp = '10.08.2024';
    }

    return { head, lines, client, paymentTypes, paymentDetails };
}

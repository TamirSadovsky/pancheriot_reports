import type { TaxInvoiceData } from './tax-invoice-pdf';

/**
 * נתוני mock לבדיקת מיקום הנתונים על גבי tax-invoice-template.pdf.
 * משמש את עמוד הבדיקה /tax-invoice/pdf-test לכוונון קואורדינטות ידני
 * בלי גישה למסד הנתונים.
 *
 * השדות תואמים לעמודות שמהן קורא renderTaxInvoicePdf:
 *   head    -> InvoiceMainHand (+ AllocationNumber)
 *   lines   -> InvoiceResiptHand
 *   client  -> ClientsList
 */
export function getMockTaxInvoiceData(): TaxInvoiceData {
    const head: Record<string, unknown> = {
        InvoiceID: 10231,
        AllocationNumber: '123456789',
        CostomerName: 'צמיגי רם בע"מ',
        Address: 'רחוב הרצל 25, תל אביב',
        DepID: 514789632,
        ConfirmationNumber: '12345678901234567',
        ConfirmationNumber9: '890123456',
        TypeOfCar: 'טויוטה קורולה',
        CarNum: '45-343-54',
        Kil: '152000',
        PhoneN: '0546371552',
        Date: new Date('2026-07-10T14:35:00'),
        Time: new Date('2026-07-10T14:35:00'),
    };

    const lines: Record<string, unknown>[] = [
        { GenerlDes: 'הצלבת צמיגים פרטי', Quntities: 1, Price: 20, TotalPrice: 20, WorkTypeID: 1 },
        { GenerlDes: 'שטיפה חיצונית', Quntities: 1, Price: 20, TotalPrice: 20, WorkTypeID: 2 },
        { GenerlDes: 'שסתום לחץ גבוה', Quntities: 1, Price: 40, TotalPrice: 40, WorkTypeID: 3 },
        { GenerlDes: 'נורה H1 12V', Quntities: 1, Price: 150, TotalPrice: 150, WorkTypeID: 4 },
        { GenerlDes: 'תיקון תקר + איזון', Quntities: 2, Price: 35, TotalPrice: 70, WorkTypeID: 5 },
        { GenerlDes: 'החלפת שמן מנוע', Quntities: 1, Price: 90, TotalPrice: 90, WorkTypeID: 6 },
    ];

    const client: Record<string, unknown> = {
        ClientName: 'מוסך הדרום בע"מ',
        // שם תיקיית הלוגו תחת public/Logos/<שם>/ (Test / Ram / Moti / Kidar / Haderch)
        LogoPath: 'Test',
        InvLable1: 'הסחורה לעיל תישאר בבעלותנו עד פירעונה המלא',
        InvLable2: 'תודה שבחרתם בנו! נשמח לראותכם שוב',
    };

    return { head, lines, client };
}

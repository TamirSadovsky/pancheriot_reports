import type { DeliveryData } from './delivery-pdf';

/**
 * נתוני mock לבדיקת מיקום הנתונים על גבי ה-template.
 * משמש את עמוד הבדיקה /delivery/pdf-test כדי לכוונן קואורדינטות ידנית
 * בלי צורך בגישה למסד הנתונים.
 *
 * השדות תואמים לעמודות שמהן קורא renderDeliveryPdf:
 *   head    -> MarketingMainHand
 *   lines   -> MarketingHand
 *   client  -> ClientsList
 */
export function getMockDeliveryData(): DeliveryData {
    const head: Record<string, unknown> = {
        ShipmentID: 12345,
        CostomerName: 'צמיגי רם בע"מ',
        TypeOfCar: 'טויוטה קורולה',
        CarNum: '45-343-54',
        Kil: '152000',
        PhoneN: '0546371552',
        Date: new Date('2026-05-30T14:35:00'),
        Time: new Date('2026-05-30T14:35:00'),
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
        // שם תיקיית הלוגו תחת public/Logos/<שם>/ (כמו בעמודת LogoPath אחרי ההמרה).
        // שנו לשם תיקייה קיימת (Test / Ram / Moti / Kidar / Haderch) כדי לבדוק מיקום לוגו.
        LogoPath: 'Test',
        InvLable1: 'הסחורה לעיל תישאר בבעלותנו עד פירעונה המלא',
        InvLable2: 'תודה שבחרתם בנו! נשמח לראותכם שוב',
    };

    return { head, lines, client };
}

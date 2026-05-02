// app/actions/reports.ts
'use server'
import { executeQuery } from '@/lib/db';
import sql from 'mssql';

export async function getTireSales(clientId: number, start: string, end: string) {
    // קריאה לפרוצדורה SetItemTotals
    const result = await executeQuery('SetItemTotals', [
        { name: 'ClientID', type: sql.Int, value: clientId },
        { name: 'StartDate', type: sql.Date, value: start },
        { name: 'EndDate', type: sql.Date, value: end }
    ]) as any; // הוספת as any פותרת את שגיאת ה-TypeScript שמוצגת בתמונה

    // הפרוצדורה מחזירה מספר SELECT-ים:
    // 1. סיכום צמיגים
    // 2. סיכום תקרים
    // 3. פירוט לפי דגם
    return {
        tiresCount: result.recordsets[0],
        tekerCount: result.recordsets[1],
        details: result.recordsets[2]
    };
}
'use server'
import { executeQuery } from '@/lib/db';
import sql from 'mssql';

export async function getTireReport(clientId: number, startDate: string, endDate: string) {
    console.log("--- Report Debug Start ---");
    console.log(`Params: ClientID=${clientId}, Start=${startDate}, End=${endDate}`);

    try {
        const result = await executeQuery('SetItemTotals', [
            { name: 'ClientID', type: sql.Int, value: clientId },
            { name: 'StartDate', type: sql.Date, value: startDate },
            { name: 'EndDate', type: sql.Date, value: endDate }
        ]) as any;

        // לוגים לבדיקת מה חוזר מה-DB
        console.log("1. Total Tire Result Set:", JSON.stringify(result.recordsets[0], null, 2));
        console.log("2. Total Teker Result Set:", JSON.stringify(result.recordsets[1], null, 2));
        console.log("3. Detailed Items Result Set (first 3 rows):", JSON.stringify(result.recordsets[2]?.slice(0, 3), null, 2));

        return {
            success: true,
            summary: {
                // הגישה לשדות היא לפי המבנה שהפרוצדורה מחזירה (לעיתים ללא שם שדה בשל ה-sum)
                totalTires: result.recordsets[0][0]?.[''] ?? result.recordsets[0][0]?.TotalQuntities ?? 0,
                totalTeker: result.recordsets[1][0]?.[''] ?? result.recordsets[1][0]?.TotalQuntities ?? 0
            },
            details: result.recordsets[2] || []
        };
    } catch (error: any) {
        console.error("--- Report SQL Error ---");
        console.error("Message:", error.message);
        return { success: false, message: error.message };
    } finally {
        console.log("--- Report Debug End ---");
    }
}
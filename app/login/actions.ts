'use server'
import { executeQuery } from '@/lib/db';
import sql from 'mssql';

export async function loginAction(data: { userName: string }) {
    console.log("--- Server Debug Start ---");
    // בדיקה מה סוג הנתון שהתקבל
    console.log("Type of data received:", typeof data);
    console.log("Content of data:", JSON.stringify(data));

    try {
        // וידוא שהאובייקט קיים והשם בפנים לא ריק
        if (!data || !data.userName) {
            console.log("Error: userName property is missing inside the object");
            return { success: false, message: "שם משתמש לא זוהה בשרת" };
        }

        console.log("SQL Call: Executing UsersPass for user:", data.userName);

        const result = await executeQuery('UsersPass', [
            { name: 'UserName', type: sql.NVarChar, value: data.userName }
        ]) as any;

        if (result.recordset && result.recordset.length > 0) {
            console.log("DB Success: User found, ClientID:", result.recordset[0].ClientID);
            return { success: true, user: result.recordset[0] };
        }

        console.log("DB Notice: User not found in Users table");
        return { success: false, message: "משתמש לא נמצא" };

    } catch (error: any) {
        console.error("--- DATABASE ERROR ---");
        console.error("Code:", error.code);
        console.error("Message:", error.message);
        return { success: false, message: "תקלת תקשורת מול בסיס הנתונים: " + (error.code || "") };
    } finally {
        console.log("--- Server Debug End ---");
    }
}
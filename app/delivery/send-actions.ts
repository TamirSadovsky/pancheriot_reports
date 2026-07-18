'use server';

import { executeSql } from '@/lib/db';
import { generateDeliveryPdf } from '@/lib/delivery-pdf';
import { sendDeliveryPdfViaEmail, type ClientMailCredentials } from '@/lib/email-delivery';
import { sendDeliveryPdfViaWhatsApp } from '@/lib/whatsapp-delivery';
import sql from 'mssql';

/**
 * שולף את פרטי המייל הספציפיים של הלקוח (MailToSendFrom + MailCred) מ-ClientsList.
 * מחזיר null אם חסר אחד מהם — ואז נשלח מהחשבון הגלובלי שב-.env.
 */
async function getClientMailCredentials(clientId: number): Promise<ClientMailCredentials | null> {
    try {
        const res = await executeSql(
            `SELECT [MailToSendFrom], [MailCred] FROM [dbo].[ClientsList] WHERE [ClientID] = @ClientID`,
            [{ name: 'ClientID', type: sql.Int(), value: clientId }],
        );
        const row = res.recordset?.[0] as { MailToSendFrom?: unknown; MailCred?: unknown } | undefined;
        const fromEmail = String(row?.MailToSendFrom ?? '').trim();
        // App passwords מוצגים בקבוצות עם רווחים — מסירים רווחים לפני השימוש
        const password = String(row?.MailCred ?? '').replace(/\s+/g, '');
        if (!fromEmail || !password) return null;
        return { fromEmail, password };
    } catch (e: unknown) {
        console.error('getClientMailCredentials:', e instanceof Error ? e.message : e);
        return null;
    }
}

export type DeliverySendChannel = 'whatsapp' | 'email';

export type SendDeliveryNoteParams = {
    clientId: number;
    shipmentId: number;
    customerId: number;
    customerName: string;
    phone: string;
    email: string;
    channels: DeliverySendChannel[];
};

export type SendDeliveryNoteResult =
    | { success: true; whatsappSent: boolean; emailSent: boolean }
    | { success: false; message: string };

export async function sendDeliveryNoteToCustomer(
    params: SendDeliveryNoteParams,
): Promise<SendDeliveryNoteResult> {
    const { clientId, shipmentId, customerName, phone, email, channels } = params;
    const wantWhatsApp = channels.includes('whatsapp');
    const wantEmail = channels.includes('email');

    if (!wantWhatsApp && !wantEmail) {
        return { success: false, message: 'בחר לפחות ערוץ שליחה אחד' };
    }
    if (wantWhatsApp && !phone.trim()) {
        return { success: false, message: 'נא להזין מספר טלפון לווטסאפ' };
    }
    if (wantEmail && !email.trim()) {
        return { success: false, message: 'נא להזין כתובת מייל' };
    }

    try {
        const { pdf: pdfBuffer } = await generateDeliveryPdf(clientId, shipmentId);
        const filename = `delivery_${clientId}_${shipmentId}.pdf`;

        let whatsappSent = false;
        let emailSent = false;

        if (wantWhatsApp) {
            await sendDeliveryPdfViaWhatsApp(phone.trim(), pdfBuffer, filename);
            whatsappSent = true;
        }
        if (wantEmail) {
            const mailCreds = await getClientMailCredentials(clientId);
            await sendDeliveryPdfViaEmail(email.trim(), pdfBuffer, filename, customerName, mailCreds);
            emailSent = true;
        }

        return { success: true, whatsappSent, emailSent };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('sendDeliveryNoteToCustomer:', msg);
        return { success: false, message: msg };
    }
}

export type UpdateCustomerContactParams = {
    clientId: number;
    customerId: number;
    phone: string;
    email: string;
};

export async function updateCustomerContact(
    params: UpdateCustomerContactParams,
): Promise<{ success: true } | { success: false; message: string }> {
    const { clientId, customerId, phone, email } = params;
    try {
        await executeSql(
            `UPDATE [dbo].[Customers]
             SET [CellPhone] = @Phone,
                 [Phone1] = CASE WHEN @Phone <> '' THEN @Phone ELSE [Phone1] END,
                 [e-mail] = @Email
             WHERE [ClientID] = @ClientID AND [CustomerID] = @CustomerID`,
            [
                { name: 'ClientID', type: sql.Int(), value: clientId },
                { name: 'CustomerID', type: sql.Int(), value: customerId },
                { name: 'Phone', type: sql.NVarChar(50), value: phone.slice(0, 50) },
                { name: 'Email', type: sql.NVarChar(150), value: email.slice(0, 150) },
            ],
        );
        return { success: true };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('updateCustomerContact:', msg);
        return { success: false, message: msg };
    }
}

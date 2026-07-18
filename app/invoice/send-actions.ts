'use server';

import { executeSql } from '@/lib/db';
import { sendDeliveryPdfViaEmail, type ClientMailCredentials } from '@/lib/email-delivery';
import { generateInvoicePdf } from '@/lib/invoice-pdf';
import { generateTaxInvoicePdf } from '@/lib/tax-invoice-pdf';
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
        const password = String(row?.MailCred ?? '').replace(/\s+/g, '');
        if (!fromEmail || !password) return null;
        return { fromEmail, password };
    } catch (e: unknown) {
        console.error('getClientMailCredentials:', e instanceof Error ? e.message : e);
        return null;
    }
}

export type InvoiceSendChannel = 'whatsapp' | 'email';

/** סוג המסמך — קובע מאיזו טבלה נשלף ה-PDF ואת הכיתוב בהודעה. */
export type InvoiceDocType = 'invoice' | 'taxInvoice';

export type SendInvoiceParams = {
    clientId: number;
    invoiceId: number;
    customerName: string;
    phone: string;
    email: string;
    channels: InvoiceSendChannel[];
    docType?: InvoiceDocType;
};

export type SendInvoiceResult =
    | {
          success: true;
          whatsappSent: boolean;
          emailSent: boolean;
          whatsappError?: string;
          emailError?: string;
      }
    | { success: false; message: string };

/** הופך שגיאת SMTP/אימות להודעה ברורה וברת-פעולה למשתמש. */
function describeMailError(e: unknown): string {
    const err = e as { code?: string; responseCode?: number; message?: string };
    const msg = err?.message ? String(err.message) : String(e);
    const isAuth =
        err?.code === 'EAUTH' ||
        err?.responseCode === 535 ||
        /auth|535|credential|username and password/i.test(msg);
    if (isAuth) {
        return 'שגיאת אימות מייל — הסיסמה/כתובת השולח של הלקוח (MailToSendFrom/MailCred) נדחו. ב-Gmail יש להשתמש ב"סיסמת אפליקציה" (App Password) עם אימות דו-שלבי פעיל.';
    }
    return msg;
}

export async function sendInvoiceToCustomer(params: SendInvoiceParams): Promise<SendInvoiceResult> {
    const { clientId, invoiceId, customerName, phone, email, channels } = params;
    const docType: InvoiceDocType = params.docType ?? 'invoice';
    const isTax = docType === 'taxInvoice';
    const docLabel = isTax ? 'חשבונית מס' : 'חשבונית';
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

    let pdfBuffer: Buffer;
    try {
        ({ pdf: pdfBuffer } = isTax
            ? await generateTaxInvoicePdf(clientId, invoiceId)
            : await generateInvoicePdf(clientId, invoiceId));
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('sendInvoiceToCustomer (pdf):', msg);
        return { success: false, message: `יצירת ה-PDF נכשלה: ${msg}` };
    }
    const filename = `${isTax ? 'tax_invoice' : 'invoice'}_${clientId}_${invoiceId}.pdf`;

    // כל ערוץ נשלח בנפרד — כשל באחד לא מבטל את השני.
    let whatsappSent = false;
    let emailSent = false;
    let whatsappError: string | undefined;
    let emailError: string | undefined;

    if (wantWhatsApp) {
        try {
            await sendDeliveryPdfViaWhatsApp(phone.trim(), pdfBuffer, filename);
            whatsappSent = true;
        } catch (e: unknown) {
            whatsappError = e instanceof Error ? e.message : String(e);
            console.error('sendInvoiceToCustomer (whatsapp):', whatsappError);
        }
    }
    if (wantEmail) {
        try {
            const mailCreds = await getClientMailCredentials(clientId);
            await sendDeliveryPdfViaEmail(
                email.trim(),
                pdfBuffer,
                filename,
                customerName,
                mailCreds,
                docLabel,
            );
            emailSent = true;
        } catch (e: unknown) {
            emailError = describeMailError(e);
            console.error('sendInvoiceToCustomer (email):', e instanceof Error ? e.message : e);
        }
    }

    const allOk = (!wantWhatsApp || whatsappSent) && (!wantEmail || emailSent);
    if (!allOk && !whatsappSent && !emailSent) {
        // שום ערוץ לא הצליח — מחזירים שגיאה כללית עם הסיבה הזמינה.
        return { success: false, message: emailError ?? whatsappError ?? 'השליחה נכשלה' };
    }
    return { success: true, whatsappSent, emailSent, whatsappError, emailError };
}

export type UpdateInvoiceCustomerContactParams = {
    clientId: number;
    customerId: number;
    phone: string;
    email: string;
};

/** עדכון טלפון/מייל בכרטיס הלקוח (רק כשיש לקוח אמיתי — לא "לקוח מזדמן"). */
export async function updateInvoiceCustomerContact(
    params: UpdateInvoiceCustomerContactParams,
): Promise<{ success: true } | { success: false; message: string }> {
    const { clientId, customerId, phone, email } = params;
    if (!customerId || customerId <= 0) {
        return { success: false, message: 'לקוח מזדמן — אין כרטיס לקוח לעדכון' };
    }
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
        console.error('updateInvoiceCustomerContact:', msg);
        return { success: false, message: msg };
    }
}

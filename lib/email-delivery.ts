import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

/** פרטי שליחת מייל ספציפיים ללקוח (מתוך ClientsList). */
export type ClientMailCredentials = {
    /** MailToSendFrom — כתובת המייל שממנה נשלח */
    fromEmail: string;
    /** MailCred — סיסמת אפליקציה (לרוב Gmail App Password) */
    password: string;
};

/** טרנספורטר מבוסס פרטי הלקוח. ברירת מחדל: Gmail (smtp.gmail.com:465). */
function buildClientTransporter(creds: ClientMailCredentials): Transporter {
    const host = process.env.CLIENT_SMTP_HOST?.trim() || 'smtp.gmail.com';
    const port = Number(process.env.CLIENT_SMTP_PORT ?? '465');
    return nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user: creds.fromEmail, pass: creds.password },
    });
}

/** טרנספורטר גלובלי מתוך משתני סביבה (fallback כשאין פרטי לקוח). */
function buildEnvTransporter(): { transporter: Transporter; from: string } {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT ?? '587');
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!host || !user || !pass) {
        throw new Error('חסרים SMTP_HOST / SMTP_USER / SMTP_PASS לשליחת מייל');
    }
    const from = process.env.SMTP_FROM ?? user;
    return {
        transporter: nodemailer.createTransport({
            host,
            port,
            secure: port === 465,
            auth: { user, pass },
        }),
        from,
    };
}

export async function sendDeliveryPdfViaEmail(
    toEmail: string,
    pdfBuffer: Buffer,
    filename: string,
    customerName: string,
    creds?: ClientMailCredentials | null,
    docLabel: string = 'תעודת משלוח',
): Promise<void> {
    let transporter: Transporter;
    let from: string;

    if (creds && creds.fromEmail.trim() && creds.password.trim()) {
        // שולחים מהמייל הספציפי של הלקוח
        transporter = buildClientTransporter(creds);
        from = creds.fromEmail.trim();
    } else {
        // fallback לחשבון הגלובלי מ-.env
        const env = buildEnvTransporter();
        transporter = env.transporter;
        from = env.from;
    }

    await transporter.sendMail({
        from,
        to: toEmail,
        subject: `${docLabel} — ${customerName}`,
        text: `שלום,\n\nמצורפת ${docLabel}.\n\nבברכה`,
        html: `<p>שלום,</p><p>מצורפת ${docLabel}.</p><p>בברכה</p>`,
        attachments: [
            {
                filename: filename.endsWith('.pdf') ? filename : `${filename}.pdf`,
                content: pdfBuffer,
                contentType: 'application/pdf',
            },
        ],
    });
}

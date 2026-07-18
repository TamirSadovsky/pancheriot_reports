import { uploadTemplateBlob } from './azure-blob';
import { normalizeWhatsAppPhone } from './delivery-contact';

type WhatsAppApiResponse = Record<string, unknown>;

/** שליחת קובץ ת.מ. בווטסאפ — תבנית whatsapp_file_delivery (כמו Python) */
export async function sendWhatsAppFileDelivery(
    toPhone: string,
    previewUrlSuffix: string,
    downloadUrlSuffix: string,
): Promise<WhatsAppApiResponse> {
    const accessToken = process.env.ACCESS_TOKEN;
    const phoneNumberId = process.env.PHONE_NUMBER_ID;
    if (!accessToken || !phoneNumberId) {
        throw new Error('חסרים ACCESS_TOKEN / PHONE_NUMBER_ID לווטסאפ');
    }

    const url = `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`;
    const to = normalizeWhatsAppPhone(toPhone);

    const payload = {
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
            name: 'whatsapp_file_delivery',
            language: { code: 'en' },
            components: [
                {
                    type: 'button',
                    sub_type: 'url',
                    index: '0',
                    parameters: [{ type: 'text', text: previewUrlSuffix }],
                },
                {
                    type: 'button',
                    sub_type: 'url',
                    index: '1',
                    parameters: [{ type: 'text', text: downloadUrlSuffix }],
                },
            ],
        },
    };

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
    });

    const data = (await response.json()) as WhatsAppApiResponse;
    if (!response.ok) {
        throw new Error(
            typeof data.error === 'object' && data.error && 'message' in (data.error as object)
                ? String((data.error as { message?: string }).message)
                : `WhatsApp API ${response.status}`,
        );
    }
    return data;
}

/** העלאה ל-Azure + שליחה בווטסאפ */
export async function sendDeliveryPdfViaWhatsApp(
    toPhone: string,
    pdfBuffer: Buffer,
    filename: string,
): Promise<WhatsAppApiResponse> {
    const timestamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
    const safeName = filename.replace(/[^\w.\-()]/g, '_') || 'delivery.pdf';
    const baseBlobName = `whatsapp_${timestamp}_${safeName}`;

    const previewSas = await uploadTemplateBlob(`preview_${baseBlobName}`, pdfBuffer, {
        isDownload: false,
        originalFilename: safeName,
        contentType: 'application/pdf',
    });

    const downloadSas = await uploadTemplateBlob(`download_${baseBlobName}`, pdfBuffer, {
        isDownload: true,
        originalFilename: safeName,
    });

    const previewSuffix = previewSas.replace('?', '?disposition=inline&');
    const downloadSuffix = downloadSas;

    return sendWhatsAppFileDelivery(toPhone, previewSuffix, downloadSuffix);
}

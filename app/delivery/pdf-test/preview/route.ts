import { renderDeliveryPdf } from '@/lib/delivery-pdf';
import { getMockDeliveryData } from '@/lib/delivery-pdf-mock';

// תמיד לייצר מחדש — כך כל רענון משקף את הקואורדינטות העדכניות שב-delivery-pdf.ts
export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const { pdf } = await renderDeliveryPdf(getMockDeliveryData());
        return new Response(new Uint8Array(pdf), {
            status: 200,
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': 'inline; filename="delivery-test.pdf"',
                'Cache-Control': 'no-store, no-cache, must-revalidate',
            },
        });
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('pdf-test preview:', msg);
        return new Response(`PDF generation failed:\n${msg}`, {
            status: 500,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
    }
}

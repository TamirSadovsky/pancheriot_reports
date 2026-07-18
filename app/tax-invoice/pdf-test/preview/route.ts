import { renderTaxInvoicePdf } from '@/lib/tax-invoice-pdf';
import { getMockTaxInvoiceData } from '@/lib/tax-invoice-pdf-mock';

// תמיד לייצר מחדש — כל רענון משקף את הקואורדינטות העדכניות שב-tax-invoice-pdf.ts
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
    try {
        const noAlloc = new URL(req.url).searchParams.get('alloc') === '0';
        const data = getMockTaxInvoiceData();
        // בדיקת מצב "אין מספר הקצאה" — כדי לכוונן את ריבוע הכיסוי (placeholder).
        if (noAlloc) {
            data.head.AllocationNumber = '';
            data.head.ConfirmationNumber = '';
            data.head.ConfirmationNumber9 = '';
        }
        const { pdf } = await renderTaxInvoicePdf(data);
        return new Response(new Uint8Array(pdf), {
            status: 200,
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': 'inline; filename="tax-invoice-test.pdf"',
                'Cache-Control': 'no-store, no-cache, must-revalidate',
            },
        });
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('tax-invoice pdf-test preview:', msg);
        return new Response(`PDF generation failed:\n${msg}`, {
            status: 500,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
    }
}

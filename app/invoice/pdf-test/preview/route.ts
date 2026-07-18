import { renderInvoicePdf } from '@/lib/invoice-pdf';
import { getMockInvoiceData } from '@/lib/invoice-pdf-mock';

export const dynamic = 'force-dynamic';

/** ?pay=cash,credit,check — אילו צורות תשלום להקיף בבדיקה */
function parsePayParam(raw: string | null): number[] {
    if (!raw || !raw.trim() || raw.trim().toLowerCase() === 'none') return [];
    const map: Record<string, number> = {
        cash: 1,
        check: 2,
        credit: 3,
        transfer: 4,
        '1': 1,
        '2': 2,
        '3': 3,
        '4': 4,
    };
    return raw
        .split(',')
        .map((s) => map[s.trim().toLowerCase()])
        .filter((n): n is number => n != null);
}

export async function GET(req: Request) {
    try {
        const url = new URL(req.url);
        const noAlloc = url.searchParams.get('alloc') === '0';
        const paymentTypes = parsePayParam(url.searchParams.get('pay'));
        const data = getMockInvoiceData(paymentTypes);
        if (noAlloc) {
            data.head.AllocationNumber = '';
            data.head.ConfirmationNumber = '';
            data.head.ConfirmationNumber9 = '';
        }
        const { pdf } = await renderInvoicePdf(data);
        return new Response(new Uint8Array(pdf), {
            status: 200,
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': 'inline; filename="invoice-test.pdf"',
                'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
                Pragma: 'no-cache',
                Expires: '0',
            },
        });
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('invoice pdf-test preview:', msg);
        return new Response(`PDF generation failed:\n${msg}`, {
            status: 500,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
    }
}

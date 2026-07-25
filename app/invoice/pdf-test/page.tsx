'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, RefreshCw, ExternalLink, Download } from 'lucide-react';

const PREVIEW_PATH = '/invoice/pdf-test/preview';

/** השדות שמצוירים על ה-template — לעזרה ויזואלית בכיוונון (לפי חשבונית 7005). */
const FIELD_REFERENCE: { label: string; value: string; note: string }[] = [
    { label: 'חשבונית מספר', value: '7005', note: 'InvoiceID — drawHe ב-invoice-pdf.ts' },
    { label: 'שם לקוח', value: 'מוטי צמיגים', note: 'CostomerName מה-UI (לא ClientName)' },
    { label: 'סוג רכב', value: 'סוזוקי', note: 'TypeOfCar' },
    { label: 'מספר רכב', value: '2077731', note: 'CarNum' },
    { label: 'ק"מ', value: '125000', note: 'Kil' },
    { label: 'טלפון', value: '052-3344556', note: 'PhoneN' },
    { label: 'הערות', value: 'החלק יגיע באיחור', note: 'Notes' },
    {
        label: 'מספר הקצאה',
        value: '12345678901234567 + 890123456',
        note: 'ConfirmationNumber(17)+ConfirmationNumber9(9)',
    },
    { label: 'תאריך', value: '09.03.2025', note: 'Date' },
    { label: 'שעה', value: '13:53', note: 'Time' },
    { label: 'פריטים', value: '2 שורות', note: 'ראן פלאט ×4 · חילוץ ×1' },
    { label: 'ס"ה', value: '6450.00', note: 'מחושב מהפריטים' },
    { label: 'מע"מ 18%', value: '1161.00', note: 'מחושב' },
    { label: 'סה"כ', value: '7611.00', note: 'מחושב' },
    { label: 'אשראי', value: 'ויזה כ.א.ל', note: 'paymentDetails.creditText' },
    { label: "צ'ק בנק / ז.פ", value: '10 / 10.08.2024', note: 'paymentDetails.bank / zp' },
];

export default function InvoicePdfTestPage() {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [noAlloc, setNoAlloc] = useState(false);
    const [payCash, setPayCash] = useState(false);
    const [payCredit, setPayCredit] = useState(true);
    const [payCheck, setPayCheck] = useState(true);
    const [bust, setBust] = useState(() => Date.now());
    const [blobUrl, setBlobUrl] = useState<string | null>(null);

    const payParts = [
        payCash ? 'cash' : null,
        payCredit ? 'credit' : null,
        payCheck ? 'check' : null,
    ].filter(Boolean);
    const payQuery = payParts.length > 0 ? payParts.join(',') : 'none';
    const previewQuery = `t=${bust}&pay=${encodeURIComponent(payQuery)}${noAlloc ? '&alloc=0' : ''}`;
    const src = `${PREVIEW_PATH}?${previewQuery}`;

    const loadPdf = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`${PREVIEW_PATH}?${previewQuery}`, { cache: 'no-store' });
            if (!res.ok) {
                const text = await res.text();
                throw new Error(text.slice(0, 200) || `HTTP ${res.status}`);
            }
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            setBlobUrl((prev) => {
                if (prev) URL.revokeObjectURL(prev);
                return url;
            });
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : String(e));
            setBlobUrl((prev) => {
                if (prev) URL.revokeObjectURL(prev);
                return null;
            });
        } finally {
            setLoading(false);
        }
    }, [previewQuery]);

    useEffect(() => {
        void loadPdf();
        return () => {
            setBlobUrl((prev) => {
                if (prev) URL.revokeObjectURL(prev);
                return null;
            });
        };
    }, [loadPdf]);

    const refresh = () => {
        setBust(Date.now());
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col font-sans" dir="rtl">
            <header className="bg-white shadow-sm p-4 flex justify-between items-center border-b">
                <button
                    type="button"
                    onClick={() => router.push('/dashboard')}
                    className="flex items-center gap-2 text-slate-700 font-bold hover:bg-slate-100 px-4 py-2 rounded-xl transition-all"
                >
                    <ArrowRight className="w-5 h-5" />
                    מסך פתיחה
                </button>
                <h1 className="text-xl font-bold text-slate-800">בדיקת מיקום נתונים — חשבונית רגילה</h1>
                <div className="w-[140px]" aria-hidden />
            </header>

            <main className="flex-1 p-4 md:p-6 flex flex-col lg:flex-row gap-6">
                <section className="flex-1 flex flex-col bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="flex items-center gap-3 p-3 border-b bg-slate-50 flex-wrap">
                        <button
                            type="button"
                            onClick={refresh}
                            className="flex items-center gap-2 bg-blue-600 text-white font-bold px-4 py-2 rounded-xl hover:bg-blue-700 transition-all"
                        >
                            <RefreshCw className="w-4 h-4" />
                            רענן / צור מחדש
                        </button>
                        <a
                            href={src}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-2 text-slate-700 font-bold px-4 py-2 rounded-xl hover:bg-slate-200 transition-all"
                        >
                            <ExternalLink className="w-4 h-4" />
                            פתח בלשונית
                        </a>
                        <a
                            href={blobUrl ?? src}
                            download="invoice-test.pdf"
                            className="flex items-center gap-2 text-slate-700 font-bold px-4 py-2 rounded-xl hover:bg-slate-200 transition-all"
                        >
                            <Download className="w-4 h-4" />
                            הורד
                        </a>
                        <label className="flex items-center gap-2 text-sm font-bold text-slate-700 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={noAlloc}
                                onChange={(e) => {
                                    setNoAlloc(e.target.checked);
                                    setBust(Date.now());
                                }}
                                className="h-4 w-4 accent-blue-600"
                            />
                            ללא מספר הקצאה
                        </label>
                        <span className="text-sm font-bold text-slate-500">תשלום:</span>
                        {(
                            [
                                ['מזומן', payCash, setPayCash],
                                ['אשראי', payCredit, setPayCredit],
                                ["צ'ק", payCheck, setPayCheck],
                            ] as const
                        ).map(([label, checked, setChecked]) => (
                            <label
                                key={label}
                                className="flex items-center gap-1.5 text-sm font-bold text-slate-700 cursor-pointer select-none"
                            >
                                <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => {
                                        setChecked(e.target.checked);
                                        setBust(Date.now());
                                    }}
                                    className="h-4 w-4 accent-blue-600"
                                />
                                {label}
                            </label>
                        ))}
                        {loading && <span className="text-sm text-slate-400 mr-auto">טוען…</span>}
                        {error && (
                            <span className="text-sm text-red-600 mr-auto max-w-md truncate" title={error}>
                                שגיאה: {error}
                            </span>
                        )}
                    </div>
                    <div className="relative flex-1 min-h-[80vh] bg-gray-200">
                        {blobUrl ? (
                            <iframe
                                key={blobUrl}
                                src={blobUrl}
                                title="Invoice PDF preview"
                                className="absolute inset-0 w-full h-full"
                            />
                        ) : (
                            !loading && (
                                <div className="absolute inset-0 flex items-center justify-center text-slate-500">
                                    אין תצוגה
                                </div>
                            )
                        )}
                    </div>
                </section>

                <aside className="lg:w-80 shrink-0 flex flex-col gap-4">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                        <h2 className="font-black text-slate-900 mb-2">איך לכוונן</h2>
                        <ol className="text-sm text-slate-600 space-y-2 list-decimal pr-4">
                            <li>
                                ערכו קואורדינטות ב־{' '}
                                <code className="bg-slate-100 px-1 rounded text-xs">lib/invoice-pdf.ts</code>
                            </li>
                            <li>שמרו (Ctrl+S).</li>
                            <li>
                                לחצו <span className="font-bold">רענן / צור מחדש</span> כאן (לא רק F5 —
                                מציג ה-PDF בדפדפן שומר cache).
                            </li>
                        </ol>
                        <p className="text-xs text-amber-700 mt-3 font-bold">
                            תבנית: pdf-assets/invoice-template.pdf · לא tax-invoice-pdf.ts
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                        <h2 className="font-black text-slate-900 mb-3">נתוני הדמה</h2>
                        <ul className="space-y-2">
                            {FIELD_REFERENCE.map((f) => (
                                <li key={f.label} className="text-sm border-b border-gray-50 pb-2 last:border-0">
                                    <div className="flex justify-between gap-2">
                                        <span className="font-bold text-slate-700">{f.label}</span>
                                        <span className="text-slate-900">{f.value}</span>
                                    </div>
                                    <div className="text-xs text-slate-400">{f.note}</div>
                                </li>
                            ))}
                        </ul>
                    </div>
                </aside>
            </main>
        </div>
    );
}

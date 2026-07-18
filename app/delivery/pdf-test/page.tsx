'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, RefreshCw, ExternalLink, Download } from 'lucide-react';

const PREVIEW_PATH = '/delivery/pdf-test/preview';

/** השדות שמצוירים על ה-template — לעזרה ויזואלית בכיוונון. */
const FIELD_REFERENCE: { label: string; value: string; note: string }[] = [
    { label: 'מס\' תעודת משלוח', value: '12345', note: 'ShipmentID — בתוך הריבוע למעלה' },
    { label: 'שם לקוח', value: 'צמיגי רם בע"מ', note: 'לכבוד' },
    { label: 'סוג רכב', value: 'טויוטה קורולה', note: 'TypeOfCar' },
    { label: 'מספר רכב', value: '45-343-54', note: 'CarNum' },
    { label: 'ק"מ', value: '152000', note: 'Kil' },
    { label: 'טלפון', value: '0546371552', note: 'PhoneN — בתוך ריבוע טלפון' },
    { label: 'תאריך', value: '30.05.2026', note: 'Date — בתוך ריבוע תאריך' },
    { label: 'שעה', value: '14:35', note: 'Time — משמאל לתאריך' },
    { label: 'פריטים', value: '6 שורות', note: 'תיאור / כמות / מחיר / סכום' },
    { label: 'סה"כ ללא מע"מ', value: '~339', note: 'מחושב מהפריטים' },
    { label: 'מע"מ 18%', value: '~61', note: 'מחושב' },
    { label: 'סה"כ כולל מע"מ', value: '~400', note: 'מחושב' },
];

export default function PdfTestPage() {
    const router = useRouter();
    const [version, setVersion] = useState(0);
    const [loading, setLoading] = useState(true);

    const src = `${PREVIEW_PATH}?v=${version}`;

    const refresh = () => {
        setLoading(true);
        setVersion((v) => v + 1);
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col font-sans" dir="rtl">
            <header className="bg-white shadow-sm p-4 flex justify-between items-center border-b">
                <button
                    type="button"
                    onClick={() => router.push('/delivery')}
                    className="flex items-center gap-2 text-slate-700 font-bold hover:bg-slate-100 px-4 py-2 rounded-xl transition-all"
                >
                    <ArrowRight className="w-5 h-5" />
                    תעודות משלוח
                </button>
                <h1 className="text-xl font-bold text-slate-800">בדיקת מיקום נתונים על ה-PDF</h1>
                <div className="w-[140px]" aria-hidden />
            </header>

            <main className="flex-1 p-4 md:p-6 flex flex-col lg:flex-row gap-6">
                {/* אזור התצוגה */}
                <section className="flex-1 flex flex-col bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="flex items-center gap-3 p-3 border-b bg-slate-50">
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
                            href={src}
                            download="delivery-test.pdf"
                            className="flex items-center gap-2 text-slate-700 font-bold px-4 py-2 rounded-xl hover:bg-slate-200 transition-all"
                        >
                            <Download className="w-4 h-4" />
                            הורד
                        </a>
                        {loading && <span className="text-sm text-slate-400 mr-auto">טוען…</span>}
                    </div>
                    <div className="relative flex-1 min-h-[80vh] bg-gray-200">
                        <iframe
                            key={version}
                            src={src}
                            title="PDF preview"
                            className="absolute inset-0 w-full h-full"
                            onLoad={() => setLoading(false)}
                        />
                    </div>
                </section>

                {/* פאנל עזר */}
                <aside className="lg:w-80 shrink-0 flex flex-col gap-4">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                        <h2 className="font-black text-slate-900 mb-2">איך לכוונן</h2>
                        <ol className="text-sm text-slate-600 space-y-2 list-decimal pr-4">
                            <li>
                                ערכו קואורדינטות בקובץ{' '}
                                <code className="bg-slate-100 px-1 rounded text-xs">lib/delivery-pdf.ts</code>{' '}
                                (הקריאות ל-<code className="bg-slate-100 px-1 rounded text-xs">drawHe</code>).
                            </li>
                            <li>שמרו את הקובץ.</li>
                            <li>
                                לחצו <span className="font-bold">רענן / צור מחדש</span> כדי לראות את התוצאה
                                המעודכנת.
                            </li>
                        </ol>
                        <p className="text-xs text-slate-400 mt-3">
                            ציר X = הקצה הימני של הטקסט · ציר Y נמדד מלמטה למעלה. הנתונים כאן הם נתוני
                            דמה (mock) מתוך{' '}
                            <code className="bg-slate-100 px-1 rounded">lib/delivery-pdf-mock.ts</code>.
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

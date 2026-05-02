'use client'
import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { getTireReport } from '../../actions';
import { ArrowRight, Loader2, Printer } from 'lucide-react';

function ReportContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    const startDateRaw = searchParams.get('start');
    const endDateRaw = searchParams.get('end');

    // פונקציה לעיצוב תאריך לפורמט DD/MM/YY
    const formatDate = (dateStr: string | null) => {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = String(date.getFullYear()).slice(-2);
        return `${day}/${month}/${year}`;
    };

    const formattedStart = formatDate(startDateRaw);
    const formattedEnd = formatDate(endDateRaw);

    useEffect(() => {
        const run = async () => {
            if (!startDateRaw || !endDateRaw) {
                setLoading(false);
                return;
            }
            const clientId = localStorage.getItem('clientId');
            if (!clientId) {
                const next = `/reports/tires/result?start=${encodeURIComponent(startDateRaw)}&end=${encodeURIComponent(endDateRaw)}`;
                router.replace(`/login?next=${encodeURIComponent(next)}`);
                return;
            }

            const res = await getTireReport(Number(clientId), startDateRaw, endDateRaw);
            if (res.success) setData(res);
            setLoading(false);
        };
        run();
    }, [router, startDateRaw, endDateRaw]);

    if (loading) return (
        <div className="min-h-screen flex items-center justify-center bg-white">
            <div className="flex flex-col items-center gap-4">
                <Loader2 className="w-12 h-12 animate-spin text-slate-900" />
                <p className="font-bold text-slate-900 text-xl">מפיק דו"ח...</p>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-white font-sans text-slate-900" dir="rtl">
            <nav className="sticky top-0 bg-white/90 backdrop-blur-md border-b border-slate-100 z-10 px-6 py-4 no-print">
                <div className="max-w-4xl mx-auto flex justify-between items-center">
                    <button
                        onClick={() => router.back()}
                        className="flex items-center gap-2 text-slate-900 hover:bg-slate-100 px-4 py-2 rounded-xl font-black transition-all text-lg"
                    >
                        <ArrowRight className="w-6 h-6" />
                        חזרה
                    </button>
                    <button onClick={() => window.print()} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                        <Printer className="w-6 h-6 text-slate-900" />
                    </button>
                </div>
            </nav>

            <main className="max-w-4xl mx-auto p-6 md:p-12 space-y-10">
                <div className="text-center space-y-4">
                    <h1 className="text-4xl font-black tracking-tight text-slate-950">
                        צמיגים ועבודות
                    </h1>
                    {/* תצוגת תאריך בפורמט DD/MM/YY בשורה אחת */}
                    <div className="flex items-center justify-center gap-2 text-lg md:text-xl font-bold text-slate-700">
                        <span>בתאריכים:</span>
                        <span className="text-slate-950 bg-slate-100 px-3 py-1 rounded-lg border border-slate-200 tabular-nums">
                            {formattedStart}
                        </span>
                        <span className="text-slate-400">—</span>
                        <span className="text-slate-950 bg-slate-100 px-3 py-1 rounded-lg border border-slate-200 tabular-nums">
                            {formattedEnd}
                        </span>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-6 max-w-2xl mx-auto">
                    <div className="bg-slate-950 p-6 rounded-[2rem] text-white shadow-lg flex flex-col items-center justify-center text-center">
                        <p className="text-slate-400 font-bold text-sm mb-1">סה"כ צמיגים</p>
                        <p className="text-5xl font-black tabular-nums">{data?.summary.totalTires}</p>
                    </div>
                    <div className="bg-white p-6 rounded-[2rem] border-2 border-slate-950 flex flex-col items-center justify-center text-center shadow-md">
                        <p className="text-slate-500 font-bold text-sm mb-1">סה"כ תקרים</p>
                        <p className="text-5xl font-black text-slate-950 tabular-nums">{data?.summary.totalTeker}</p>
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="flex items-center gap-3">
                        <div className="h-8 w-2 bg-slate-950 rounded-full"></div>
                        <h2 className="text-2xl font-black text-slate-900">פירוט פריטים וכמויות</h2>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                        {data?.details.map((item: any, idx: number) => (
                            <div key={idx} className="flex justify-between items-center p-5 border-b border-slate-50 hover:bg-slate-50 transition-colors">
                                <span className="text-lg font-bold text-slate-800">{item.GenerlDes}</span>
                                <div className="flex items-center gap-3">
                                    <span className="text-xs font-black text-slate-400 uppercase tracking-tighter">כמות:</span>
                                    <span className="text-2xl font-black text-slate-950 bg-slate-50 px-4 py-1 rounded-xl min-w-[60px] text-center border border-slate-100">
                                        {item[''] || 0}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </main>
        </div>
    );
}

export default function TiresReportResult() {
    return (
        <Suspense fallback={<div>Loading...</div>}>
            <ReportContent />
        </Suspense>
    );
}
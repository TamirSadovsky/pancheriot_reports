'use client'
import { useState, useEffect } from 'react';
import { FileText, ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function TiresReportSettings() {
    const router = useRouter();

    useEffect(() => {
        const id = typeof window !== 'undefined' ? localStorage.getItem('clientId') : null;
        if (!id) {
            router.replace(`/login?next=${encodeURIComponent('/reports/tires')}`);
        }
    }, [router]);
    const today = new Date().toISOString().split('T')[0];

    const [startDate, setStartDate] = useState(today);
    const [endDate, setEndDate] = useState(today);

    // פונקציה לעדכון תאריך התחלה וסנכרון תאריך סיום
    const handleStartDateChange = (val: string) => {
        setStartDate(val);
        // אם התאריך שנבחר מאוחר יותר מתאריך הסיום הנוכחי, נשווה ביניהם
        if (new Date(val) > new Date(endDate)) {
            setEndDate(val);
        }
    };

    const handleGenerateReport = () => {
        router.push(`/reports/tires/result?start=${startDate}&end=${endDate}`);
    };

    return (
        <div className="min-h-screen bg-white p-4 md:p-8 flex flex-col items-center" dir="rtl">
            <div className="w-full max-w-2xl text-center mb-12">
                <h1 className="text-3xl font-bold text-black border-b-2 border-gray-100 pb-4 inline-block px-12">
                    דו"ח תקופתי צמיגים שנמכרו
                </h1>
            </div>

            <div className="w-full max-w-2xl space-y-10 bg-gray-50/50 p-10 rounded-[2.5rem] border border-gray-100 shadow-sm">

                <div className="space-y-6">
                    {/* שדה מתאריך */}
                    <div className="flex items-center justify-between gap-6">
                        <label className="text-xl font-bold text-black min-w-[100px]">מתאריך</label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => handleStartDateChange(e.target.value)}
                            className="w-full bg-white border-2 border-gray-200 rounded-xl p-3 text-lg font-medium text-black outline-none focus:border-slate-800 transition-all"
                        />
                    </div>

                    {/* שדה עד תאריך עם חסימת בחירה (min) */}
                    <div className="flex items-center justify-between gap-6">
                        <label className="text-xl font-bold text-black min-w-[100px]">עד תאריך</label>
                        <input
                            type="date"
                            value={endDate}
                            min={startDate} // חוסם בחירת תאריכים מוקדמים בלוח השנה
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full bg-white border-2 border-gray-200 rounded-xl p-3 text-lg font-medium text-black outline-none focus:border-slate-800 transition-all"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-6 pt-6">
                    <button
                        onClick={handleGenerateReport}
                        className="flex flex-col items-center gap-3 bg-white border-2 border-gray-100 p-8 rounded-3xl shadow-sm hover:shadow-xl hover:border-slate-800 transition-all group"
                    >
                        <FileText className="w-12 h-12 text-slate-800 group-hover:scale-110 transition-transform" />
                        <span className="font-bold text-black text-xl">הפק דו"ח</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            const from =
                                typeof window !== 'undefined' ? sessionStorage.getItem('tiresFrom') : null;
                            if (from === 'delivery' || from === 'invoice') {
                                sessionStorage.removeItem('tiresFrom');
                                router.push(from === 'invoice' ? '/invoice' : '/delivery');
                            } else {
                                router.push('/dashboard/hub');
                            }
                        }}
                        className="flex flex-col items-center gap-3 bg-white border-2 border-gray-100 p-8 rounded-3xl shadow-sm hover:shadow-xl hover:border-red-500 transition-all group"
                    >
                        <ArrowRight className="w-12 h-12 text-red-600 rotate-180 group-hover:scale-110 transition-transform" />
                        <span className="font-bold text-black text-xl">חזרה</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
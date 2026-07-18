'use client';

import { useRouter } from 'next/navigation';
import { BarChart3, FileText, ScrollText, ReceiptText, LogOut, ArrowRight } from 'lucide-react';

/** מסך פתיחה — עיצוב כותרת ויציאה כמו /dashboard/hub */
export default function DashboardOpeningPage() {
    const router = useRouter();

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col font-sans" dir="rtl">
            <header className="bg-white shadow-sm p-4 flex justify-between items-center border-b gap-4">
                <div
                    className="flex items-center gap-2 text-slate-700 font-bold px-3 py-2 rounded-xl shrink-0 invisible pointer-events-none select-none"
                    aria-hidden
                >
                    <ArrowRight className="w-5 h-5" />
                    מסך פתיחה
                </div>
                <h1 className="text-xl font-bold text-slate-800 flex-1 text-center">
                    מערכת ניהול פנצ&apos;ריות מרכזית
                </h1>
                <button
                    type="button"
                    onClick={() => {
                        localStorage.removeItem('clientId');
                        router.push('/login');
                    }}
                    className="flex items-center gap-2 text-red-600 font-bold hover:bg-red-50 px-4 py-2 rounded-xl transition-all shrink-0"
                >
                    <LogOut className="w-5 h-5 rotate-180" />
                    יציאה
                </button>
            </header>

            <main className="flex-1 p-6 md:p-12 flex flex-col items-center justify-center">
                <div
                    className="grid w-full max-w-6xl grid-cols-1 gap-8 md:gap-10 sm:grid-cols-2 lg:grid-cols-4 justify-center items-stretch"
                    dir="ltr"
                >
                    <button
                        type="button"
                        onClick={() => router.push('/dashboard/hub')}
                        className="group flex-1 flex flex-col items-center justify-center gap-6 rounded-[2.5rem] border border-gray-100 bg-white p-10 md:p-12 shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all min-h-[220px]"
                    >
                        <div className="p-6 rounded-full bg-blue-50 text-blue-700 group-hover:bg-blue-100 transition-colors">
                            <BarChart3 className="w-14 h-14 md:w-16 md:h-16" strokeWidth={1.5} />
                        </div>
                        <span className="text-2xl md:text-3xl font-black text-slate-900" dir="rtl">
                            דוחות
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => router.push('/delivery/create')}
                        className="group flex-1 flex flex-col items-center justify-center gap-6 rounded-[2.5rem] border border-gray-100 bg-white p-10 md:p-12 shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all min-h-[220px]"
                    >
                        <div className="p-6 rounded-full bg-slate-50 text-slate-800 group-hover:bg-slate-100 transition-colors">
                            <FileText className="w-14 h-14 md:w-16 md:h-16" strokeWidth={1.5} />
                        </div>
                        <span className="text-2xl md:text-3xl font-black text-slate-900" dir="rtl">
                            תעודת משלוח
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => router.push('/invoice/create')}
                        className="group flex flex-col items-center justify-center gap-6 rounded-[2.5rem] border border-gray-100 bg-white p-10 md:p-12 shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all min-h-[220px]"
                    >
                        <div className="p-6 rounded-full bg-slate-50 text-slate-800 group-hover:bg-slate-100 transition-colors">
                            <ScrollText className="w-14 h-14 md:w-16 md:h-16" strokeWidth={1.5} />
                        </div>
                        <span className="text-2xl md:text-3xl font-black text-slate-900" dir="rtl">
                            חשבוניות
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => router.push('/tax-invoice/create')}
                        className="group flex flex-col items-center justify-center gap-6 rounded-[2.5rem] border border-gray-100 bg-white p-10 md:p-12 shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all min-h-[220px]"
                    >
                        <div className="p-6 rounded-full bg-slate-50 text-slate-800 group-hover:bg-slate-100 transition-colors">
                            <ReceiptText className="w-14 h-14 md:w-16 md:h-16" strokeWidth={1.5} />
                        </div>
                        <span className="text-2xl md:text-3xl font-black text-slate-900" dir="rtl">
                            חשבוניות מס
                        </span>
                    </button>
                </div>
            </main>
        </div>
    );
}

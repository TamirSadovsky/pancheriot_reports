'use client';

import { useRouter } from 'next/navigation';
import { ShoppingCart, BarChart3, Receipt, Lock, ArrowRight } from 'lucide-react';

export default function DeliveryNotesPage() {
    const router = useRouter();

    const summaryOptions = [
        {
            title: 'סיכום לפי כמות צמיגים',
            icon: <ShoppingCart className="w-12 h-12 text-blue-600" />,
            description: 'דו"ח סיכומי — כמות צמיגים ותקרים',
            path: '/reports/tires',
            enabled: true,
        },
        {
            title: 'סיכום לפי הכנסות',
            icon: <BarChart3 className="w-12 h-12 text-gray-400" />,
            description: 'דו"ח הכנסות תקופתי (בקרוב)',
            path: '#',
            enabled: false,
        },
        {
            title: 'סיכום תשלומים',
            icon: <Receipt className="w-12 h-12 text-gray-400" />,
            description: 'פירוט אמצעי תשלום (בקרוב)',
            path: '#',
            enabled: false,
        },
    ];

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
                <h1 className="text-xl font-bold text-slate-800">הפקת תעודות משלוח</h1>
                <div className="w-[120px]" aria-hidden />
            </header>

            <main className="flex-1 p-6 md:p-12 flex flex-col items-center justify-center">
                <p className="text-slate-600 text-center mb-10 max-w-xl">
                    בחרו סוג דוח סיכומי. בשלב זה זמין דוח לפי{' '}
                    <span className="font-bold text-slate-900">כמות צמיגים בלבד</span>.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full max-w-6xl">
                    {summaryOptions.map((item, index) => (
                        <button
                            key={index}
                            type="button"
                            disabled={!item.enabled}
                            onClick={() => {
                                if (!item.enabled) return;
                                if (item.path === '/reports/tires') {
                                    sessionStorage.setItem('tiresFrom', 'delivery');
                                }
                                router.push(item.path);
                            }}
                            className={`
                                group relative p-10 rounded-[2.5rem] shadow-sm transition-all duration-300 flex flex-col items-center text-center space-y-6 border
                                ${item.enabled
                                    ? 'bg-white hover:shadow-2xl hover:-translate-y-2 border-gray-100 cursor-pointer'
                                    : 'bg-gray-100/50 border-gray-200 cursor-not-allowed opacity-70'}
                            `}
                        >
                            {!item.enabled && (
                                <div className="absolute top-6 left-6 text-gray-400">
                                    <Lock className="w-5 h-5" />
                                </div>
                            )}

                            <div
                                className={`p-6 rounded-full transition-colors ${item.enabled ? 'bg-blue-50 group-hover:bg-blue-100' : 'bg-gray-200'}`}
                            >
                                {item.icon}
                            </div>

                            <div>
                                <h2 className={`text-2xl font-black ${item.enabled ? 'text-slate-900' : 'text-gray-400'}`}>
                                    {item.title}
                                </h2>
                                <p className="text-gray-500 text-sm mt-2">{item.description}</p>
                            </div>
                        </button>
                    ))}
                </div>
            </main>
        </div>
    );
}

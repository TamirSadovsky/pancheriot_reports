'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingCart, BarChart3, Receipt, LogOut, Lock, ArrowRight } from 'lucide-react';

/** מסך הדוחות (שלושת הכרטיסים) — היה בעבר ב־/dashboard */
export default function DashboardHubPage() {
    const router = useRouter();
    const [clientId, setClientId] = useState<string | null>(null);

    useEffect(() => {
        const savedId = localStorage.getItem('clientId');
        if (!savedId) {
            router.push(`/login?next=${encodeURIComponent('/dashboard/hub')}`);
        } else {
            setClientId(savedId);
        }
    }, [router]);

    const menuItems = [
        {
            title: 'צמיגים שנמכרו',
            icon: <ShoppingCart className="w-12 h-12 text-blue-600" />,
            path: '/reports/tires',
            description: 'כמות צמיגים ותקרים',
            enabled: true,
        },
        {
            title: 'סיכומים',
            icon: <BarChart3 className="w-12 h-12 text-gray-400" />,
            path: '#',
            description: 'דו"ח הכנסות תקופתי (בקרוב)',
            enabled: false,
        },
        {
            title: 'סיכום תשלומים',
            icon: <Receipt className="w-12 h-12 text-gray-400" />,
            path: '#',
            description: 'פירוט אמצעי תשלום (בקרוב)',
            enabled: false,
        },
    ];

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col font-sans" dir="rtl">
            <header className="bg-white shadow-sm p-4 flex justify-between items-center border-b gap-4">
                <button
                    type="button"
                    onClick={() => router.push('/dashboard')}
                    className="flex items-center gap-2 text-slate-700 font-bold hover:bg-slate-100 px-3 py-2 rounded-xl transition-all shrink-0"
                >
                    <ArrowRight className="w-5 h-5" />
                    מסך פתיחה
                </button>
                <h1 className="text-xl font-bold text-slate-800 flex-1 text-center">מערכת דוחות - לקוח #{clientId}</h1>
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

            <main className="flex-1 p-6 md:p-12 flex items-center justify-center">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full max-w-6xl">
                    {menuItems.map((item, index) => (
                        <button
                            key={index}
                            type="button"
                            disabled={!item.enabled}
                            onClick={() => item.enabled && router.push(item.path)}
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

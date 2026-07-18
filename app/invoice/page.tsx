'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** מעבר ישיר ליצירת חשבונית */
export default function InvoiceIndexPage() {
    const router = useRouter();

    useEffect(() => {
        router.replace('/invoice/create');
    }, [router]);

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center font-sans" dir="rtl">
            <p className="text-slate-600">טוען…</p>
        </div>
    );
}

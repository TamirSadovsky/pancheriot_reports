'use client';

import { X } from 'lucide-react';
import { FIELD_INPUT_CLASS } from '../constants';

export type CustomerSelectionSectionProps = {
    customerName: string;
    setCustomerName: (v: string) => void;
    /** ח.פ / ע.מ של הלקוח — נשמר ב-DepID */
    companyId: string;
    setCompanyId: (v: string) => void;
    carNumber: string;
    setCarNumber: (v: string) => void;
    clearCustomer: () => void;
    carLookupLoading?: boolean;
    carLookupError?: string | null;
    carLookupCandidates?: Record<string, unknown>[];
    pickCarLookupCandidate?: (row: Record<string, unknown>) => void;
};

function rowLabel(row: Record<string, unknown>): string {
    const name = row.CustomerName ?? row.Name ?? row.CostomerName;
    const car = row.CarNum ?? row.carNum;
    const type = row.TypeOfCar;
    const parts = [name, car, type].filter((v) => v != null && String(v).trim() !== '');
    return parts.length > 0 ? parts.map(String).join(' · ') : 'רשומה';
}

export function CustomerSelectionSection({
    customerName,
    setCustomerName,
    companyId,
    setCompanyId,
    carNumber,
    setCarNumber,
    clearCustomer,
    carLookupLoading = false,
    carLookupError = null,
    carLookupCandidates = [],
    pickCarLookupCandidate,
}: CustomerSelectionSectionProps) {
    const hasContent =
        customerName.trim().length > 0 ||
        companyId.trim().length > 0 ||
        carNumber.trim().length > 0;

    return (
        <div className="space-y-4 rounded-2xl border-2 border-dashed border-gray-200 bg-white/80 p-4 md:p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-xl font-bold text-black">
                    לקוח <span className="text-red-600">*</span>
                </span>
                {hasContent && (
                    <button
                        type="button"
                        onClick={clearCustomer}
                        className="inline-flex items-center gap-1 self-start rounded-lg px-3 py-1.5 text-sm font-bold text-red-600 hover:bg-red-50"
                    >
                        <X className="h-4 w-4" />
                        נקה
                    </button>
                )}
            </div>

            <div className="grid gap-4 sm:grid-cols-1">
                <div>
                    <label className="mb-1 block text-sm font-bold text-slate-600">שם לקוח</label>
                    <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className={FIELD_INPUT_CLASS}
                        autoComplete="name"
                    />
                </div>
                <div>
                    <label className="mb-1 block text-sm font-bold text-slate-600">ח.פ / ע.מ</label>
                    <input
                        type="text"
                        inputMode="numeric"
                        value={companyId}
                        onChange={(e) => setCompanyId(e.target.value.replace(/\D/g, '').slice(0, 9))}
                        className={FIELD_INPUT_CLASS}
                        autoComplete="off"
                        placeholder="חובה בחשבונית מעל 5,000 ₪"
                    />
                </div>
                <div>
                    <label className="mb-1 block text-sm font-bold text-slate-600">מספר רכב</label>
                    <input
                        type="text"
                        value={carNumber}
                        onChange={(e) => setCarNumber(e.target.value)}
                        className={FIELD_INPUT_CLASS}
                        autoComplete="off"
                    />
                    {carLookupLoading && (
                        <p className="mt-1 text-sm text-slate-500">מחפש בבסיס הנתונים…</p>
                    )}
                    {!carLookupLoading && carLookupError && (
                        <p className="mt-1 text-sm text-amber-700">{carLookupError}</p>
                    )}
                    {carLookupCandidates.length > 1 && pickCarLookupCandidate && (
                        <ul className="mt-2 space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-2">
                            {carLookupCandidates.map((row, i) => (
                                <li key={i}>
                                    <button
                                        type="button"
                                        onClick={() => pickCarLookupCandidate(row)}
                                        className="w-full rounded-md px-3 py-2 text-right text-sm font-medium text-slate-800 hover:bg-white"
                                    >
                                        {rowLabel(row)}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </div>
    );
}

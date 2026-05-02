'use client';

import { Loader2, Search, X } from 'lucide-react';
import type { CustomerSelectionSource, SelectionMode } from '../types';
import { FIELD_INPUT_CLASS } from '../constants';
import { str } from '../utils';

export type CustomerSelectionSectionProps = {
    mode: SelectionMode;
    setMode: (m: SelectionMode) => void;
    nameQuery: string;
    setNameQuery: (v: string) => void;
    carQuery: string;
    setCarQuery: (v: string) => void;
    listResults: Record<string, unknown>[];
    loadingSearch: boolean;
    searchError: string | null;
    selectedRow: Record<string, unknown> | null;
    selectionSource: CustomerSelectionSource;
    displayCustomerName: string;
    clearSelection: () => void;
    applyCustomerFromListRow: (row: Record<string, unknown>) => void;
    applyCustomerFromCarRow: (row: Record<string, unknown>) => void;
    runNameSearch: () => void;
    runCarSearch: () => void;
    resetModeAndQueries: () => void;
};

export function CustomerSelectionSection({
    mode,
    setMode,
    nameQuery,
    setNameQuery,
    carQuery,
    setCarQuery,
    listResults,
    loadingSearch,
    searchError,
    selectedRow,
    selectionSource,
    displayCustomerName,
    clearSelection,
    applyCustomerFromListRow,
    applyCustomerFromCarRow,
    runNameSearch,
    runCarSearch,
    resetModeAndQueries,
}: CustomerSelectionSectionProps) {
    return (
        <div className="space-y-4 rounded-2xl border-2 border-dashed border-gray-200 bg-white/80 p-4 md:p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-xl font-bold text-black">
                    לקוח <span className="text-red-600">*</span>
                </span>
                {selectedRow && (
                    <button
                        type="button"
                        onClick={clearSelection}
                        className="inline-flex items-center gap-1 self-start rounded-lg px-3 py-1.5 text-sm font-bold text-red-600 hover:bg-red-50"
                    >
                        <X className="h-4 w-4" />
                        נקה בחירה
                    </button>
                )}
            </div>

            <div className="flex flex-wrap gap-3">
                <button
                    type="button"
                    onClick={() => {
                        setMode('name');
                        resetModeAndQueries();
                    }}
                    className={`rounded-full px-4 py-2 text-sm font-bold transition-all ${
                        mode === 'name'
                            ? 'bg-slate-900 text-white'
                            : 'bg-gray-100 text-slate-700 hover:bg-gray-200'
                    }`}
                >
                    חיפוש לפי שם
                </button>
                <button
                    type="button"
                    onClick={() => {
                        setMode('car');
                        resetModeAndQueries();
                    }}
                    className={`rounded-full px-4 py-2 text-sm font-bold transition-all ${
                        mode === 'car'
                            ? 'bg-slate-900 text-white'
                            : 'bg-gray-100 text-slate-700 hover:bg-gray-200'
                    }`}
                >
                    חיפוש לפי מספר רכב
                </button>
            </div>

            {mode === 'name' && (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="min-w-0 flex-1">
                        <label className="mb-1 block text-sm font-bold text-slate-600">שם לקוח </label>
                        <input
                            type="text"
                            value={nameQuery}
                            onChange={(e) => setNameQuery(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), runNameSearch())}
                            className={FIELD_INPUT_CLASS}
                            placeholder="הקלד לחיפוש..."
                        />
                    </div>
                    <button
                        type="button"
                        onClick={runNameSearch}
                        disabled={!nameQuery.trim()}
                        className="inline-flex h-[52px] shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 font-bold text-white transition hover:bg-black disabled:opacity-50"
                    >
                        {loadingSearch ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
                        חפש
                    </button>
                </div>
            )}

            {mode === 'car' && (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="min-w-0 flex-1">
                        <label className="mb-1 block text-sm font-bold text-slate-600">מספר רכב</label>
                        <input
                            type="text"
                            value={carQuery}
                            onChange={(e) => setCarQuery(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), runCarSearch())}
                            className={`${FIELD_INPUT_CLASS} text-right`}
                            placeholder="הקלד מספר רכב מדויק"
                            dir="rtl"
                            disabled={loadingSearch}
                        />
                    </div>
                    <button
                        type="button"
                        onClick={runCarSearch}
                        disabled={loadingSearch || !carQuery.trim()}
                        className="inline-flex h-[52px] shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 font-bold text-white transition hover:bg-black disabled:opacity-50"
                    >
                        {loadingSearch ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
                        חפש
                    </button>
                </div>
            )}

            {searchError && <p className="text-sm font-bold text-red-600">{searchError}</p>}

            {mode === 'name' && listResults.length > 0 && !selectedRow && (
                <div className="max-h-56 overflow-y-auto rounded-xl border-2 border-gray-100 bg-white">
                    <p className="border-b border-gray-100 bg-gray-50 px-3 py-2 text-sm font-bold text-slate-600">
                        בחרו לקוח מהרשימה ({listResults.length})
                    </p>
                    <ul className="divide-y divide-gray-100">
                        {listResults.map((row, idx) => {
                            const id = str(row, 'CustomerID', 'InternalID');
                            const name = str(row, 'Name');
                            const rawCar = row.CarNum;
                            const car =
                                rawCar == null || rawCar === false
                                    ? ''
                                    : String(rawCar).trim().toLowerCase() === 'false'
                                      ? ''
                                      : String(rawCar).trim();
                            const key = id ? `${id}-${idx}` : `row-${idx}`;
                            return (
                                <li key={key}>
                                    <button
                                        type="button"
                                        onClick={() => applyCustomerFromListRow(row)}
                                        className="w-full px-3 py-3 text-right transition hover:bg-blue-50"
                                    >
                                        <span className="font-bold text-slate-900">{name || '—'}</span>
                                        {car ? <span className="mr-2 text-slate-500">· רכב {car}</span> : null}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}

            {mode === 'car' && listResults.length > 1 && !selectedRow && (
                <div className="max-h-56 overflow-y-auto rounded-xl border-2 border-gray-100 bg-white">
                    <p className="border-b border-gray-100 bg-gray-50 px-3 py-2 text-sm font-bold text-slate-600">
                        נמצאו מספר רכבים — בחרו שורה ({listResults.length})
                    </p>
                    <ul className="divide-y divide-gray-100">
                        {listResults.map((row, idx) => {
                            const id = str(row, 'CustomerID', 'InternalID');
                            const name = str(row, 'CustomerName');
                            const car = str(row, 'CarNum');
                            const typ = str(row, 'TypeOfCar');
                            const key = id ? `${id}-${idx}` : `car-${idx}`;
                            return (
                                <li key={key}>
                                    <button
                                        type="button"
                                        onClick={() => applyCustomerFromCarRow(row)}
                                        className="w-full px-3 py-3 text-right transition hover:bg-blue-50"
                                    >
                                        <span className="font-bold text-slate-900">{name || '—'}</span>
                                        <span className="mr-2 text-slate-600">
                                            · {car}
                                            {typ ? ` · ${typ}` : ''}
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}

            {selectedRow && displayCustomerName && (
                <div className="rounded-xl border-2 border-green-200 bg-green-50/80 px-4 py-3">
                    <p className="text-sm font-bold text-green-800">נבחר</p>
                    <p className="text-lg font-black text-slate-900">{displayCustomerName}</p>
                    {selectionSource === 'name' && (
                        <p className="mt-1 text-xs text-slate-600">
                            מזהה לקוח: {str(selectedRow, 'CustomerID') || '—'}
                        </p>
                    )}
                    {selectionSource === 'car' && (
                        <p className="mt-1 text-xs text-slate-600">
                            מזהה לקוח: {str(selectedRow, 'CustomerID') || '—'} · מקור: חיפוש לפי רכב
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

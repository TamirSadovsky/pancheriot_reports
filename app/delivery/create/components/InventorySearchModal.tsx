'use client';

import { Loader2, X } from 'lucide-react';
import { useCallback, useState } from 'react';
import { findTsmigimList } from '../../actions';
import { FIELD_INPUT_CLASS, SELECT_INPUT_CLASS } from '../constants';
import { num, qml, str } from '../utils';

type InventorySearchModalProps = {
    open: boolean;
    clientId: number;
    groupId: number;
    manufacturers: Record<string, unknown>[];
    onClose: () => void;
    onApply: (row: Record<string, unknown>) => void;
};

export function InventorySearchModal({
    open,
    clientId,
    groupId,
    manufacturers,
    onClose,
    onApply,
}: InventorySearchModalProps) {
    const [manufacturer, setManufacturer] = useState('');
    const [wide, setWide] = useState('');
    const [hatach, setHatach] = useState('');
    const [hight, setHight] = useState('');
    const [includeZeroMl, setIncludeZeroMl] = useState(false);
    const [rows, setRows] = useState<Record<string, unknown>[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [picked, setPicked] = useState<Record<string, unknown> | null>(null);
    /** הדגשה לפי מיקום ברשימה — LineID/OurID לעיתים 0 או כפולים ואז כולם נראים נבחרים */
    const [pickedIndex, setPickedIndex] = useState<number | null>(null);

    const reset = useCallback(() => {
        setManufacturer('');
        setWide('');
        setHatach('');
        setHight('');
        setIncludeZeroMl(false);
        setRows([]);
        setError(null);
        setPicked(null);
        setPickedIndex(null);
    }, []);

    const handleClose = useCallback(() => {
        reset();
        onClose();
    }, [onClose, reset]);

    const runSearch = useCallback(async () => {
        const wideTrim = wide.trim();
        const hatachTrim = hatach.trim();
        const hightTrim = hight.trim();
        const w = wideTrim ? parseFloat(wideTrim) : null;
        const h = hatachTrim ? parseFloat(hatachTrim) : null;
        const ht = hightTrim ? parseFloat(hightTrim) : null;
        if (
            (wideTrim && !Number.isFinite(w)) ||
            (hatachTrim && !Number.isFinite(h)) ||
            (hightTrim && !Number.isFinite(ht))
        ) {
            setError('רוחב / חתך / גובה חייבים להיות מספרים');
            return;
        }

        const caseInfo = `${w != null ? '1' : '0'}${h != null ? '1' : '0'}${ht != null ? '1' : '0'}`;
        const withZeroML = includeZeroMl ? 0 : 1;

        setLoading(true);
        setError(null);
        setRows([]);
        setPicked(null);
        setPickedIndex(null);
        try {
            const res = await findTsmigimList(clientId, manufacturer, w, h, ht, caseInfo, withZeroML);
            if (!res.success) {
                setError('message' in res ? res.message : 'שגיאת חיפוש');
                return;
            }
            setRows(res.rows);
            if (res.rows.length === 0) setError('לא נמצאו צמיגים למידות שנבחרו');
        } finally {
            setLoading(false);
        }
    }, [clientId, manufacturer, wide, hatach, hight, includeZeroMl]);

    const confirm = useCallback(() => {
        if (!picked) return;
        onApply(picked);
        handleClose();
    }, [picked, onApply, handleClose]);

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inventory-modal-title"
            dir="rtl"
            onClick={(e) => {
                if (e.target === e.currentTarget) handleClose();
            }}
        >
            <div className="max-h-[90vh] w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl flex flex-col">
                <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
                    <h2 id="inventory-modal-title" className="text-lg font-black text-slate-900">
                        חיפוש צמיג ממלאי
                    </h2>
                    <button
                        type="button"
                        onClick={handleClose}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                        aria-label="סגור"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="space-y-3 overflow-y-auto p-4">
                    <div>
                        <label className="mb-1 block text-xs font-bold text-slate-600">יצרן</label>
                        <div className="relative">
                            <select
                                value={manufacturer}
                                onChange={(e) => setManufacturer(e.target.value)}
                                className={SELECT_INPUT_CLASS}
                            >
                                <option value="">כל היצרנים</option>
                                {manufacturers.map((m, i) => {
                                    const name = str(m, 'MenufacturerName');
                                    const mid = m.MenufacturerID;
                                    const key = mid != null ? String(mid) : `mfr-${i}`;
                                    return (
                                        <option key={key} value={name}>
                                            {name}
                                        </option>
                                    );
                                })}
                            </select>
                        </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                        {/* סדר ויזואלי: גובה | חתך | רוחב (ב־RTL ימין→שמאל) — מיפוי לשרת ללא שינוי: רוחב→wide, גובה→hight */}
                        <div>
                            <label className="mb-1 block text-xs font-bold text-slate-600">גובה</label>
                            <input
                                type="number"
                                step="any"
                                value={hight}
                                onChange={(e) => setHight(e.target.value)}
                                className={FIELD_INPUT_CLASS}
                            />
                        </div>
                        <div>
                            <label className="mb-1 block text-xs font-bold text-slate-600">חתך</label>
                            <input
                                type="number"
                                step="any"
                                value={hatach}
                                onChange={(e) => setHatach(e.target.value)}
                                className={FIELD_INPUT_CLASS}
                            />
                        </div>
                        <div>
                            <label className="mb-1 block text-xs font-bold text-slate-600">רוחב</label>
                            <input
                                type="number"
                                step="any"
                                value={wide}
                                onChange={(e) => setWide(e.target.value)}
                                className={FIELD_INPUT_CLASS}
                            />
                        </div>
                    </div>
                    <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                        <input
                            type="checkbox"
                            checked={includeZeroMl}
                            onChange={(e) => setIncludeZeroMl(e.target.checked)}
                            className="h-4 w-4"
                        />
                        כולל מלאי אפס
                    </label>
                    <button
                        type="button"
                        onClick={() => void runSearch()}
                        disabled={loading}
                        className="w-full rounded-xl bg-blue-600 py-3 font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                        {loading ? (
                            <span className="inline-flex items-center justify-center gap-2">
                                <Loader2 className="h-5 w-5 animate-spin" />
                                מחפש…
                            </span>
                        ) : (
                            'חפש במלאי'
                        )}
                    </button>
                    {error && <p className="text-sm font-bold text-red-600">{error}</p>}

                    {rows.length > 0 && (
                        <div className="rounded-xl border border-gray-200 overflow-hidden">
                            <p className="bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600">
                                בחר שורה — יצרן, תאור, מחיר ומלאי
                            </p>
                            <ul className="max-h-48 divide-y divide-gray-100 overflow-y-auto text-sm">
                                {rows.map((r, idx) => {
                                    const lid = Math.floor(num(r, 'LineID'));
                                    const mfr = str(r, 'MenufacturerName');
                                    const desc = str(r, 'Description');
                                    const price = num(r, 'Price');
                                    const q = qml(r);
                                    const descTrim = desc.trim();
                                    const selected = pickedIndex === idx;
                                    return (
                                        <li key={`${lid}-${idx}-${num(r, 'OurID')}-${descTrim.slice(0, 20)}`}>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setPicked(r);
                                                    setPickedIndex(idx);
                                                }}
                                                className={`flex w-full flex-col gap-0.5 px-3 py-2 text-right transition hover:bg-blue-50 ${selected ? 'bg-blue-100' : ''
                                                    }`}
                                            >
                                                <span className="font-bold text-slate-900">
                                                    {mfr || '—'}
                                                </span>
                                                <span className="text-sm font-medium text-slate-800">
                                                    {desc || '—'}
                                                </span>
                                                <span className="text-xs text-slate-600">
                                                    מחיר: {price} · מלאי: {q != null ? String(q) : '—'}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    )}
                </div>

                <div className="flex gap-2 border-t border-gray-100 p-4">
                    <button
                        type="button"
                        onClick={handleClose}
                        className="flex-1 rounded-xl border-2 border-gray-200 py-3 font-bold text-slate-700 hover:bg-gray-50"
                    >
                        ביטול
                    </button>
                    <button
                        type="button"
                        disabled={!picked}
                        onClick={confirm}
                        className="flex-1 rounded-xl bg-blue-600 py-3 font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                        אישור
                    </button>
                </div>
            </div>
        </div>
    );
}

'use client';

import { ChevronDown, ChevronUp, Loader2, Plus, Trash2 } from 'lucide-react';
import type { CategoryOption, LineItem } from '../types';
import { FIELD_INPUT_CLASS, LINE_NOTES_MAX_LENGTH, SELECT_INPUT_CLASS } from '../constants';
import { num, str } from '../utils';
import { InventorySearchModal } from './InventorySearchModal';

export type OrderLineItemsSectionProps = {
    clientId: number | null;
    lineItems: LineItem[];
    categoryOptions: CategoryOption[];
    manufacturers: Record<string, unknown>[];
    itemsByGroup: Record<string, Record<string, unknown>[]>;
    tsmigByLine: Record<string, Record<string, unknown>[]>;
    loadingGroupId: string | null;
    inventoryModal: { lineId: string; groupId: number } | null;
    openInventoryModal: (lineId: string) => void;
    closeInventoryModal: () => void;
    applyInventoryRowFromModal: (row: Record<string, unknown>) => void;
    updateLineItem: (lineId: string, patch: Partial<LineItem>) => void;
    onCategoryChange: (lineId: string, categoryId: string) => void | Promise<void>;
    onProductChange: (lineId: string, productId: string, categoryId: string) => void;
    addLineItem: () => void;
    removeLineItem: (lineId: string) => void;
    bumpQuantity: (lineId: string, delta: number) => void;
    fillQuantityFromStock: (lineId: string) => void;
    lineTotal: (qty: number, price: number, discount: number) => number;
};

export function OrderLineItemsSection({
    clientId,
    lineItems,
    categoryOptions,
    manufacturers,
    itemsByGroup,
    tsmigByLine,
    loadingGroupId,
    inventoryModal,
    openInventoryModal,
    closeInventoryModal,
    applyInventoryRowFromModal,
    updateLineItem,
    onCategoryChange,
    onProductChange,
    addLineItem,
    removeLineItem,
    bumpQuantity,
    fillQuantityFromStock,
    lineTotal,
}: OrderLineItemsSectionProps) {
    return (
        <div className="border-t-2 border-gray-200 pt-8 mt-4 space-y-6">
            <h3 className="text-right text-xl font-black text-slate-900">פריטים:</h3>

            <div className="space-y-6">
                {lineItems.map((line, index) => {
                    const catMeta = categoryOptions.find((c) => c.id === line.categoryId);
                    const isTireCategory = Boolean(catMeta?.itemBox);
                    const invoiceRows = itemsByGroup[line.categoryId] ?? [];
                    const tsmigRows = tsmigByLine[line.id] ?? [];
                    const loadingThis = loadingGroupId === line.categoryId;
                    const total = lineTotal(line.quantity, line.price, line.discount);

                    return (
                        <div
                            key={line.id}
                            className="rounded-2xl border-2 border-gray-100 bg-white p-5 shadow-sm space-y-4"
                        >
                            <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-3">
                                <span className="text-sm font-bold text-slate-500">פריט {index + 1}</span>
                                {lineItems.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => removeLineItem(line.id)}
                                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-bold text-red-600 hover:bg-red-50"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                        הסר
                                    </button>
                                )}
                            </div>

                            <div>
                                <label className="mb-1 block text-sm font-bold text-slate-600">
                                    קטגוריה <span className="text-slate-400">*</span>
                                </label>
                                <div className="relative">
                                    <select
                                        value={line.categoryId}
                                        onChange={(e) => void onCategoryChange(line.id, e.target.value)}
                                        className={SELECT_INPUT_CLASS}
                                    >
                                        <option value="">בחר קטגוריה</option>
                                        {categoryOptions.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.label}
                                                {c.itemBox ? ' (מלאי)' : ''}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
                                </div>
                                {loadingThis && (
                                    <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        טוען פריטים לקטגוריה…
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="mb-1 block text-sm font-bold text-slate-600">
                                    בחר/י מוצר <span className="text-slate-400">*</span>
                                </label>
                                <div className="relative">
                                    <select
                                        value={line.productId}
                                        onChange={(e) =>
                                            onProductChange(line.id, e.target.value, line.categoryId)
                                        }
                                        className={SELECT_INPUT_CLASS}
                                        disabled={!line.categoryId || (isTireCategory && tsmigRows.length === 0)}
                                    >
                                        <option value="">
                                            {!line.categoryId
                                                ? 'קודם בחרו קטגוריה'
                                                : isTireCategory
                                                  ? tsmigRows.length ? 'בחר צמיג מהתוצאות'
                                                      : 'לחצו ממלאי ליד הכמות או מלאו תאור בסעיף תאור / הערות'
                                                  : invoiceRows.length
                                                    ? 'בחר פריט'
                                                    : 'אין פריטים — טוען או ריק'}
                                        </option>
                                        {!isTireCategory &&
                                            invoiceRows.map((r, idx) => {
                                                const desc = str(r, 'Description');
                                                return (
                                                    <option key={`inv-${idx}`} value={`inv-${idx}`}>
                                                        {desc}
                                                    </option>
                                                );
                                            })}
                                        {isTireCategory &&
                                            tsmigRows.map((r, idx) => {
                                                const lid = Math.floor(num(r, 'LineID'));
                                                const desc = str(r, 'Description');
                                                const size = str(r, 'Size');
                                                return (
                                                    <option key={`tsmig-${lid}-${idx}`} value={`tsmig-${lid}`}>
                                                        {desc}
                                                        {size ? ` · ${size}` : ''}
                                                    </option>
                                                );
                                            })}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
                                </div>
                            </div>

                            <div>
                                <div className="mb-1 flex items-center justify-between gap-2">
                                    <label className="block text-sm font-bold text-slate-600">
                                        תאור / הערות
                                    </label>
                                    <span className="text-xs font-medium text-slate-400 tabular-nums">
                                        {line.description.length}/{LINE_NOTES_MAX_LENGTH}
                                    </span>
                                </div>
                                <textarea
                                    value={line.description}
                                    onChange={(e) =>
                                        updateLineItem(line.id, {
                                            description: e.target.value.slice(0, LINE_NOTES_MAX_LENGTH),
                                        })
                                    }
                                    maxLength={LINE_NOTES_MAX_LENGTH}
                                    rows={3}
                                    placeholder="יתווסף לשם המוצר בחשבונית (למשל: באר שבע)"
                                    className={`${FIELD_INPUT_CLASS} min-h-[80px] resize-y text-base`}
                                />
                            </div>

                            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                                <div className="min-w-0 flex-1">
                                    <label className="mb-1 block text-sm font-bold text-slate-600">
                                        כמות <span className="text-slate-400">*</span>
                                    </label>
                                    {/* כמו באפיון: שדה כמות, חצים, כפתור ממלאי כחול בצד */}
                                    <div className="flex flex-wrap items-stretch gap-2">
                                        <input
                                            type="number"
                                            min={1}
                                            max={9999}
                                            value={line.quantity}
                                            onChange={(e) => {
                                                const v = parseInt(e.target.value, 10);
                                                updateLineItem(line.id, {
                                                    quantity: Number.isFinite(v)
                                                        ? Math.max(1, Math.min(9999, v))
                                                        : 1,
                                                });
                                            }}
                                            className={`${FIELD_INPUT_CLASS} min-h-[46px] max-w-[120px] text-center text-base tabular-nums`}
                                        />
                                        <div className="flex flex-col rounded-xl border-2 border-gray-200 bg-white overflow-hidden">
                                            <button
                                                type="button"
                                                onClick={() => bumpQuantity(line.id, 1)}
                                                className="flex h-7 w-10 items-center justify-center border-b border-gray-100 text-slate-700 hover:bg-gray-50"
                                                aria-label="הגדל כמות"
                                            >
                                                <ChevronUp className="h-4 w-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => bumpQuantity(line.id, -1)}
                                                className="flex h-7 w-10 items-center justify-center text-slate-700 hover:bg-gray-50"
                                                aria-label="הקטן כמות"
                                            >
                                                <ChevronDown className="h-4 w-4" />
                                            </button>
                                        </div>
                                        {isTireCategory && line.categoryId && (
                                            <button
                                                type="button"
                                                onClick={() => openInventoryModal(line.id)}
                                                className="min-h-[46px] min-w-[5.5rem] rounded-lg bg-blue-600 px-5 text-base font-bold text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.98]"
                                            >
                                                ממלאי
                                            </button>
                                        )}
                                        {isTireCategory && line.productId && (
                                            <button
                                                type="button"
                                                onClick={() => fillQuantityFromStock(line.id)}
                                                className="min-h-[46px] rounded-lg border-2 border-blue-200 bg-blue-50 px-3 text-sm font-bold text-blue-800 hover:bg-blue-100"
                                                title="הגדר כמות לפי הכמות במלאי"
                                            >
                                                מלאי → כמות
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <div>
                                    <label className="mb-1 block text-xs font-bold text-slate-600">מחיר</label>
                                    <input
                                        type="number"
                                        min={0}
                                        step={0.01}
                                        value={line.price || ''}
                                        onChange={(e) => {
                                            const v = parseFloat(e.target.value);
                                            updateLineItem(line.id, {
                                                price: Number.isFinite(v) ? Math.max(0, v) : 0,
                                            });
                                        }}
                                        className={`${FIELD_INPUT_CLASS} text-base tabular-nums`}
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-bold text-slate-600">הנחה</label>
                                    <input
                                        type="number"
                                        min={0}
                                        step={0.01}
                                        value={line.discount || ''}
                                        onChange={(e) => {
                                            const v = parseFloat(e.target.value);
                                            updateLineItem(line.id, {
                                                discount: Number.isFinite(v) ? Math.max(0, v) : 0,
                                            });
                                        }}
                                        className={`${FIELD_INPUT_CLASS} text-base tabular-nums`}
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-bold text-slate-600">סה&quot;כ</label>
                                    <input
                                        readOnly
                                        value={total}
                                        className={`${FIELD_INPUT_CLASS} bg-gray-50 text-base tabular-nums`}
                                    />
                                </div>
                            </div>

                            <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 text-sm text-slate-600">
                                <span>
                                    <span className="font-bold text-slate-800">קוד פריט:</span> {line.itemCode}
                                </span>
                                <span>
                                    <span className="font-bold text-slate-800">מלאי מעודכן:</span>{' '}
                                    {line.stockDisplay}
                                </span>
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="flex justify-center pt-2">
                <button
                    type="button"
                    onClick={addLineItem}
                    className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-base font-bold text-blue-600 transition hover:bg-blue-50"
                >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-blue-600 text-blue-600">
                        <Plus className="h-5 w-5" strokeWidth={2.5} />
                    </span>
                    הוסף פריט נוסף
                </button>
            </div>

            {clientId != null && inventoryModal != null && (
                <InventorySearchModal
                    open
                    clientId={clientId}
                    groupId={inventoryModal.groupId}
                    manufacturers={manufacturers}
                    onClose={closeInventoryModal}
                    onApply={applyInventoryRowFromModal}
                />
            )}
        </div>
    );
}

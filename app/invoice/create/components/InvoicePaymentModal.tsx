'use client';

import {
    ArrowRightLeft,
    Banknote,
    Check,
    CreditCard,
    Loader2,
    Plus,
    ScrollText,
    Trash2,
    X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    getBanksList,
    getClientBanksList,
    getClientCreditCardsList,
    savePaymentsForInvoice,
} from '../../actions';
import { FIELD_INPUT_CLASS } from '../constants';
import {
    PAYMENT_METHOD_LABEL,
    entrySummary,
    entryToRowInput,
    type PaymentEntry,
    type PaymentMethod,
} from '../payment-types';

export type InvoicePaymentModalProps = {
    clientId: number;
    invoiceId: number;
    invoiceTotal: number;
    customerName: string;
    /** נקרא לאחר שמירת התשלומים בהצלחה (מעבר לשלב שליחת החשבונית). */
    onSaved: () => void;
    /** נקרא בדילוג/יציאה ללא שמירת תשלומים. */
    onComplete: () => void;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/** מוסיף חודש לתאריך בפורמט YYYY-MM-DD (של input type=date). */
function addOneMonth(dateStr: string): string {
    if (!dateStr) return '';
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return dateStr;
    const base = new Date(y, m - 1, d);
    const targetMonth = base.getMonth() + 1;
    base.setMonth(targetMonth);
    // טיפול בגלישת חודש (למשל 31 בחודש קצר) — חוזרים ליום האחרון של החודש המבוקש
    if (base.getMonth() !== ((targetMonth % 12) + 12) % 12) base.setDate(0);
    const yy = base.getFullYear();
    const mm = String(base.getMonth() + 1).padStart(2, '0');
    const dd = String(base.getDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
}

const METHODS: { id: PaymentMethod; icon: typeof Banknote; accent: string }[] = [
    { id: 'cash', icon: Banknote, accent: 'green' },
    { id: 'credit', icon: CreditCard, accent: 'blue' },
    { id: 'check', icon: ScrollText, accent: 'amber' },
    { id: 'transfer', icon: ArrowRightLeft, accent: 'violet' },
];

type BankOption = { bankId: string; bankName: string };
type ClientBankOption = {
    myId: string;
    bankName: string;
    bankId: string;
    branchId: string;
    accountNum: string;
    label: string;
};
type CreditCardOption = { name: string };

const str = (v: unknown): string => (v == null ? '' : String(v).trim());

type FormState = {
    creditCardName: string;
    cardNumber: string;
    numPayCredit: string;
    checkNum: string;
    bank: string;
    branch: string;
    accountNum: string;
    dueDate: string;
    reference: string;
    transferAccountId: string;
};

const EMPTY_FORM: FormState = {
    creditCardName: '',
    cardNumber: '',
    numPayCredit: '',
    checkNum: '',
    bank: '',
    branch: '',
    accountNum: '',
    dueDate: '',
    reference: '',
    transferAccountId: '',
};

function newPaymentId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `pay-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function InvoicePaymentModal({
    clientId,
    invoiceId,
    invoiceTotal,
    customerName,
    onSaved,
    onComplete,
}: InvoicePaymentModalProps) {
    const [entries, setEntries] = useState<PaymentEntry[]>([]);
    const [method, setMethod] = useState<PaymentMethod>('cash');
    const [amountStr, setAmountStr] = useState<string>(invoiceTotal > 0 ? String(round2(invoiceTotal)) : '');
    const [form, setForm] = useState<FormState>(EMPTY_FORM);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const [banks, setBanks] = useState<BankOption[]>([]);
    const [clientBanks, setClientBanks] = useState<ClientBankOption[]>([]);
    const [creditCards, setCreditCards] = useState<CreditCardOption[]>([]);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            const [banksRes, clientBanksRes, cardsRes] = await Promise.all([
                getBanksList(),
                getClientBanksList(clientId),
                getClientCreditCardsList(clientId),
            ]);
            if (cancelled) return;
            if (banksRes.success) {
                setBanks(
                    banksRes.rows.map((r) => ({
                        bankId: str(r.BankID),
                        bankName: str(r.BankName),
                    })),
                );
            }
            if (clientBanksRes.success) {
                setClientBanks(
                    clientBanksRes.rows.map((r) => {
                        const bankName = str(r.BankName);
                        const accountNum = str(r.AccountNum);
                        const branchId = str(r.BranchID);
                        return {
                            myId: str(r.MyID),
                            bankName,
                            bankId: str(r.BankID),
                            branchId,
                            accountNum,
                            label:
                                [bankName, branchId && `סניף ${branchId}`, accountNum && `חשבון ${accountNum}`]
                                    .filter(Boolean)
                                    .join(' · ') || str(r.GenDes) || `חשבון ${str(r.MyID)}`,
                        };
                    }),
                );
            }
            if (cardsRes.success) {
                setCreditCards(
                    cardsRes.rows
                        .map((r) => ({ name: str(r.Name) }))
                        .filter((c) => c.name.length > 0),
                );
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [clientId]);

    const paid = useMemo(() => round2(entries.reduce((s, e) => s + e.amount, 0)), [entries]);
    const remaining = useMemo(() => round2(invoiceTotal - paid), [invoiceTotal, paid]);
    const settled = Math.abs(remaining) < 0.005 && entries.length > 0;

    const setFormField = useCallback((k: keyof FormState, v: string) => {
        setForm((f) => ({ ...f, [k]: v }));
    }, []);

    const fillRemaining = useCallback(() => {
        setError(null);
        setAmountStr(remaining > 0 ? String(remaining) : '');
    }, [remaining]);

    const resetForm = useCallback((nextAmount: number) => {
        setForm(EMPTY_FORM);
        setAmountStr(nextAmount > 0 ? String(round2(nextAmount)) : '');
    }, []);

    const addPayment = useCallback(() => {
        const amount = round2(parseFloat(amountStr));
        if (!Number.isFinite(amount) || amount <= 0) {
            setError('יש להזין סכום גדול מאפס');
            return;
        }
        if (amount - remaining > 0.005) {
            setError('הסכום גדול מהיתרה לתשלום');
            return;
        }
        if (method === 'check' && !form.checkNum.trim()) {
            setError("יש להזין מספר צ'ק");
            return;
        }
        if (method === 'credit' && !form.creditCardName.trim()) {
            setError('יש לבחור/להזין סוג כרטיס אשראי');
            return;
        }
        const transferAccount =
            method === 'transfer'
                ? clientBanks.find((a) => a.myId === form.transferAccountId)
                : undefined;
        if (method === 'transfer' && clientBanks.length > 0 && !transferAccount) {
            setError('יש לבחור חשבון בנק להעברה');
            return;
        }

        const entry: PaymentEntry = {
            id: newPaymentId(),
            method,
            amount,
            creditCardName: form.creditCardName.trim() || undefined,
            cardNumber: form.cardNumber.trim() || undefined,
            numPayCredit: form.numPayCredit ? Number(form.numPayCredit) : undefined,
            checkNum: form.checkNum.trim() || undefined,
            bank: (transferAccount?.bankId ?? form.bank).trim() || undefined,
            branch: (transferAccount?.branchId ?? form.branch).trim() || undefined,
            accountNum: (transferAccount?.accountNum ?? form.accountNum).trim() || undefined,
            dueDate: form.dueDate.trim() || undefined,
            reference: transferAccount?.label ?? (form.reference.trim() || undefined),
        };

        setEntries((prev) => [...prev, entry]);
        resetForm(round2(remaining - amount));
    }, [amountStr, remaining, method, form, clientBanks, resetForm]);

    /** שומר את הצ'ק הנוכחי ומכין את הצ'ק העוקב: מספר +1, פירעון +חודש, אותו סכום/בנק/סניף/חשבון. */
    const addCheckAndNext = useCallback(() => {
        const amount = round2(parseFloat(amountStr));
        if (!Number.isFinite(amount) || amount <= 0) {
            setError('יש להזין סכום גדול מאפס');
            return;
        }
        if (amount - remaining > 0.005) {
            setError('הסכום גדול מהיתרה לתשלום');
            return;
        }
        if (!form.checkNum.trim()) {
            setError("יש להזין מספר צ'ק");
            return;
        }

        const entry: PaymentEntry = {
            id: newPaymentId(),
            method: 'check',
            amount,
            checkNum: form.checkNum.trim(),
            bank: form.bank.trim() || undefined,
            branch: form.branch.trim() || undefined,
            accountNum: form.accountNum.trim() || undefined,
            dueDate: form.dueDate.trim() || undefined,
        };
        setEntries((prev) => [...prev, entry]);

        // הכנת הצ'ק הבא
        const nextNum = String((parseInt(form.checkNum.replace(/\D/g, ''), 10) || 0) + 1);
        const nextRemaining = round2(remaining - amount);
        setForm((f) => ({ ...f, checkNum: nextNum, dueDate: addOneMonth(f.dueDate) }));
        setAmountStr(nextRemaining > 0 ? String(Math.min(amount, nextRemaining)) : '');
        setError(null);
    }, [amountStr, remaining, form]);

    const removePayment = useCallback((id: string) => {
        setError(null);
        setEntries((prev) => prev.filter((e) => e.id !== id));
    }, []);

    const handleSave = useCallback(async () => {
        if (!settled) return;
        setSaving(true);
        setError(null);
        try {
            const rows = entries.map(entryToRowInput);
            const res = await savePaymentsForInvoice(clientId, invoiceId, rows);
            if (!res.success) {
                setError(res.message ?? 'שגיאה בשמירת התשלומים');
                return;
            }
            onSaved();
        } finally {
            setSaving(false);
        }
    }, [settled, entries, clientId, invoiceId, onSaved]);

    const exitWithout = useCallback(() => {
        if (entries.length > 0 || amountStr) {
            const ok = window.confirm('לצאת ללא שמירת צורת תשלום? החשבונית כבר נשמרה.');
            if (!ok) return;
        }
        onComplete();
    }, [entries.length, amountStr, onComplete]);

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3"
            dir="rtl"
            role="dialog"
            aria-modal="true"
        >
            <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
                {/* כותרת */}
                <div className="flex items-start justify-between gap-3 border-b p-5">
                    <div>
                        <h2 className="text-xl font-bold text-slate-900">צורת תשלום</h2>
                        <p className="mt-1 text-sm text-slate-600">
                            חשבונית #{invoiceId}
                            {customerName ? ` — ${customerName}` : ''}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={exitWithout}
                        disabled={saving}
                        className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                        aria-label="סגור"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto" dir="ltr">
                    <div className="space-y-5 p-5" dir="rtl">
                    {/* סיכום סכומים */}
                    <div className="grid grid-cols-3 gap-3">
                        <SummaryBox label="סה״כ בחשבונית" value={invoiceTotal} tone="neutral" />
                        <SummaryBox label="שולם" value={paid} tone="neutral" />
                        <SummaryBox label="הפרש" value={remaining} tone={settled ? 'ok' : 'warn'} />
                    </div>

                    {/* בחירת אמצעי תשלום */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {METHODS.map((m) => {
                            const Icon = m.icon;
                            const active = method === m.id;
                            return (
                                <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => {
                                        setMethod(m.id);
                                        setError(null);
                                    }}
                                    aria-pressed={active}
                                    className={`flex flex-col items-center gap-2 rounded-xl border-2 p-3 transition-all ${
                                        active
                                            ? 'border-blue-500 bg-blue-50'
                                            : 'border-slate-200 bg-white hover:border-slate-300'
                                    }`}
                                >
                                    <Icon
                                        className={`h-6 w-6 ${active ? 'text-blue-600' : 'text-slate-400'}`}
                                    />
                                    <span
                                        className={`text-sm font-bold ${
                                            active ? 'text-blue-700' : 'text-slate-500'
                                        }`}
                                    >
                                        {PAYMENT_METHOD_LABEL[m.id]}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* שדות לפי אמצעי תשלום */}
                    {(method === 'credit' || method === 'check' || method === 'transfer') && (
                    <div>
                    {method === 'credit' && (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <Field label="סוג כרטיס אשראי">
                                {creditCards.length > 0 ? (
                                    <select
                                        className={FIELD_INPUT_CLASS}
                                        value={form.creditCardName}
                                        onChange={(e) => setFormField('creditCardName', e.target.value)}
                                    >
                                        <option value="">בחר/י כרטיס…</option>
                                        {creditCards.map((c) => (
                                            <option key={c.name} value={c.name}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        className={FIELD_INPUT_CLASS}
                                        value={form.creditCardName}
                                        onChange={(e) => setFormField('creditCardName', e.target.value)}
                                        placeholder="ויזה / ישראכרט / מאסטרקארד…"
                                    />
                                )}
                            </Field>
                            <Field label="מספר כרטיס">
                                <input
                                    className={`${FIELD_INPUT_CLASS} text-left`}
                                    dir="ltr"
                                    inputMode="numeric"
                                    value={form.cardNumber}
                                    onChange={(e) => setFormField('cardNumber', e.target.value)}
                                />
                            </Field>
                            <Field label="מספר תשלומים">
                                <input
                                    className={`${FIELD_INPUT_CLASS} text-right`}
                                    dir="ltr"
                                    inputMode="numeric"
                                    value={form.numPayCredit}
                                    onChange={(e) =>
                                        setFormField('numPayCredit', e.target.value.replace(/\D/g, ''))
                                    }
                                    placeholder="1"
                                />
                            </Field>
                        </div>
                    )}

                    {method === 'check' && (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                            <Field label="מספר צ'ק">
                                <input
                                    className={`${FIELD_INPUT_CLASS} text-left`}
                                    dir="ltr"
                                    inputMode="numeric"
                                    value={form.checkNum}
                                    onChange={(e) => setFormField('checkNum', e.target.value.replace(/\D/g, ''))}
                                />
                            </Field>
                            <Field label="בנק">
                                {banks.length > 0 ? (
                                    <select
                                        className={FIELD_INPUT_CLASS}
                                        value={form.bank}
                                        onChange={(e) => setFormField('bank', e.target.value)}
                                    >
                                        <option value="">בחר/י בנק…</option>
                                        {banks.map((b) => (
                                            <option key={b.bankId} value={b.bankId}>
                                                {b.bankName}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        className={`${FIELD_INPUT_CLASS} text-left`}
                                        dir="ltr"
                                        inputMode="numeric"
                                        value={form.bank}
                                        onChange={(e) => setFormField('bank', e.target.value.replace(/\D/g, ''))}
                                    />
                                )}
                            </Field>
                            <Field label="סניף">
                                <input
                                    className={`${FIELD_INPUT_CLASS} text-left`}
                                    dir="ltr"
                                    inputMode="numeric"
                                    value={form.branch}
                                    onChange={(e) => setFormField('branch', e.target.value.replace(/\D/g, ''))}
                                />
                            </Field>
                            <Field label="מספר חשבון">
                                <input
                                    className={`${FIELD_INPUT_CLASS} text-left`}
                                    dir="ltr"
                                    inputMode="numeric"
                                    value={form.accountNum}
                                    onChange={(e) => setFormField('accountNum', e.target.value)}
                                />
                            </Field>
                            <Field label="תאריך פירעון">
                                <input
                                    type="date"
                                    className={`${FIELD_INPUT_CLASS} text-left`}
                                    dir="ltr"
                                    value={form.dueDate}
                                    onChange={(e) => setFormField('dueDate', e.target.value)}
                                />
                            </Field>
                        </div>
                    )}

                    {method === 'transfer' && (
                        <Field label="חשבון בנק להעברה">
                            {clientBanks.length > 0 ? (
                                <select
                                    className={FIELD_INPUT_CLASS}
                                    value={form.transferAccountId}
                                    onChange={(e) => setFormField('transferAccountId', e.target.value)}
                                >
                                    <option value="">בחר/י חשבון…</option>
                                    {clientBanks.map((a) => (
                                        <option key={a.myId} value={a.myId}>
                                            {a.label}
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <input
                                    className={`${FIELD_INPUT_CLASS} text-left`}
                                    dir="ltr"
                                    value={form.reference}
                                    onChange={(e) => setFormField('reference', e.target.value)}
                                    placeholder="אסמכתא / חשבון"
                                />
                            )}
                        </Field>
                    )}
                    </div>
                    )}

                    {/* סכום */}
                    <div className="rounded-xl border-2 border-slate-200 bg-slate-50 p-4">
                        <div className="flex items-end justify-between gap-3">
                            <div className="flex-1">
                                <label className="mb-1 block text-sm font-bold text-slate-600">סכום</label>
                                <input
                                    className={`${FIELD_INPUT_CLASS} text-right text-2xl font-bold`}
                                    dir="ltr"
                                    inputMode="decimal"
                                    value={amountStr}
                                    onChange={(e) => {
                                        const v = e.target.value.replace(/[^\d.]/g, '');
                                        setAmountStr(v);
                                        setError(null);
                                    }}
                                    placeholder="0.00"
                                />
                            </div>
                            <button
                                type="button"
                                onClick={fillRemaining}
                                className="h-12 shrink-0 rounded-xl border-2 border-blue-200 bg-white px-4 font-bold text-blue-700 hover:bg-blue-50"
                            >
                                מלא יתרה
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={addPayment}
                            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 font-bold text-white hover:bg-blue-700"
                        >
                            <Plus className="h-5 w-5" />
                            הוסף תשלום
                        </button>

                        {/* מקום קבוע לכפתור "צ'ק עוקב" כדי שגובה המודל לא ישתנה במעבר בין אמצעי תשלום */}
                        <div className="mt-2 h-11">
                            {method === 'check' && (
                                <button
                                    type="button"
                                    onClick={addCheckAndNext}
                                    title="הוסף צ'ק עוקב — מספר +1, פירעון +חודש"
                                    className="inline-flex h-full w-full items-center justify-center gap-2 rounded-xl border-2 border-amber-300 bg-amber-50 font-bold text-amber-700 hover:bg-amber-100"
                                >
                                    <Plus className="h-4 w-4" />
                                    צ'ק עוקב
                                </button>
                            )}
                        </div>
                    </div>

                    {/* רשימת תשלומים */}
                    {entries.length > 0 && (
                        <div className="space-y-2">
                            {entries.map((e) => (
                                <div
                                    key={e.id}
                                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3"
                                >
                                    <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-600">
                                        {PAYMENT_METHOD_LABEL[e.method]}
                                    </span>
                                    <span className="min-w-0 flex-1 truncate text-sm text-slate-500">
                                        {entrySummary(e)}
                                    </span>
                                    <span className="font-bold text-slate-900">
                                        {e.amount.toFixed(2)} ₪
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => removePayment(e.id)}
                                        className="rounded-lg p-1 text-red-500 hover:bg-red-50"
                                        aria-label="הסר"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                    {error && <p className="text-sm font-medium text-red-600">{error}</p>}
                    </div>
                </div>

                {/* כפתורי פעולה */}
                <div className="flex flex-col gap-2 border-t p-5 sm:flex-row-reverse">
                    <button
                        type="button"
                        onClick={() => void handleSave()}
                        disabled={!settled || saving}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-3 font-bold text-white hover:bg-green-700 disabled:opacity-50"
                    >
                        {saving ? (
                            <>
                                <Loader2 className="h-5 w-5 animate-spin" />
                                שומר…
                            </>
                        ) : (
                            <>
                                <Check className="h-5 w-5" />
                                שמור תשלומים
                            </>
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={exitWithout}
                        disabled={saving}
                        className="flex-1 rounded-xl border-2 border-slate-300 px-4 py-3 font-bold text-slate-700 hover:bg-slate-50"
                    >
                        יציאה
                    </button>
                </div>
            </div>
        </div>
    );
}

function SummaryBox({
    label,
    value,
    tone,
}: {
    label: string;
    value: number;
    tone: 'neutral' | 'ok' | 'warn';
}) {
    const toneClass =
        tone === 'ok'
            ? 'border-green-300 bg-green-50 text-green-700'
            : tone === 'warn'
              ? 'border-amber-300 bg-amber-50 text-amber-700'
              : 'border-slate-200 bg-slate-50 text-slate-800';
    return (
        <div className={`rounded-xl border-2 p-3 text-center ${toneClass}`}>
            <div className="text-xs font-bold opacity-80">{label}</div>
            <div className="mt-1 text-xl font-black tabular-nums">{value.toFixed(2)}</div>
        </div>
    );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div>
            <label className="mb-1 block text-sm font-bold text-slate-600">{label}</label>
            {children}
        </div>
    );
}

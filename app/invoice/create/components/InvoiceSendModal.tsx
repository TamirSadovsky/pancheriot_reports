'use client';

import { Check, Loader2, Mail, MessageCircle, X } from 'lucide-react';
import { useCallback, useState } from 'react';
import {
    sendInvoiceToCustomer,
    updateInvoiceCustomerContact,
    type InvoiceDocType,
    type InvoiceSendChannel,
} from '../../send-actions';
import { FIELD_INPUT_CLASS } from '../constants';

export type InvoiceSendStep = {
    invoiceId: number;
    customerId: number;
    customerName: string;
    /** ערכים מקוריים — הטלפון נלקח מהחשבונית עצמה (תומך גם בלקוח מזדמן) */
    originalPhone: string;
    originalEmail: string;
    phone: string;
    email: string;
};

export type InvoiceSendModalProps = {
    clientId: number;
    step: InvoiceSendStep;
    onClose: () => void;
    onComplete: () => void;
    docType?: InvoiceDocType;
};

export function InvoiceSendModal({
    clientId,
    step,
    onClose,
    onComplete,
    docType = 'invoice',
}: InvoiceSendModalProps) {
    const docLabel = docType === 'taxInvoice' ? 'חשבונית מס' : 'חשבונית';
    const [phone, setPhone] = useState(step.phone);
    const [email, setEmail] = useState(step.email);
    const [sendWhatsApp, setSendWhatsApp] = useState(Boolean(step.phone.trim()));
    const [sendEmail, setSendEmail] = useState(Boolean(step.email.trim()));
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);

    const hasCustomerCard = step.customerId > 0;
    const contactChanged =
        phone.trim() !== step.originalPhone.trim() || email.trim() !== step.originalEmail.trim();

    const handleSend = useCallback(async () => {
        const channels: InvoiceSendChannel[] = [];
        if (sendWhatsApp) channels.push('whatsapp');
        if (sendEmail) channels.push('email');

        setSending(true);
        setError(null);
        setSuccessMsg(null);
        try {
            const res = await sendInvoiceToCustomer({
                clientId,
                invoiceId: step.invoiceId,
                customerName: step.customerName,
                phone: phone.trim(),
                email: email.trim(),
                channels,
                docType,
            });

            if (!res.success) {
                setError(res.message ?? 'שגיאה בשליחה');
                return;
            }

            const parts: string[] = [];
            if (res.whatsappSent) parts.push('וואטסאפ');
            if (res.emailSent) parts.push('מייל');
            setSuccessMsg(parts.length ? `נשלח בהצלחה (${parts.join(' + ')})` : null);

            // כשל חלקי — ערוץ אחד נכשל. מציגים את הסיבה ולא יוצאים אוטומטית.
            const failMsg = res.emailError ?? res.whatsappError;
            if (failMsg) {
                setError(failMsg);
                return;
            }

            if (hasCustomerCard && contactChanged) {
                const save = window.confirm(
                    'פרטי הקשר השתנו.\n\nלשמור את הטלפון/מייל המעודכנים בכרטיס הלקוח?',
                );
                if (save) {
                    const upd = await updateInvoiceCustomerContact({
                        clientId,
                        customerId: step.customerId,
                        phone: phone.trim(),
                        email: email.trim(),
                    });
                    if (!upd.success) {
                        setError(upd.message ?? 'השליחה הצליחה אך שמירת הלקוח נכשלה');
                        return;
                    }
                }
            }

            setTimeout(onComplete, 1200);
        } finally {
            setSending(false);
        }
    }, [
        clientId,
        contactChanged,
        docType,
        email,
        hasCustomerCard,
        onComplete,
        phone,
        sendEmail,
        sendWhatsApp,
        step.customerId,
        step.customerName,
        step.invoiceId,
    ]);

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            dir="rtl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="invoice-send-title"
        >
            <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-5">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h2 id="invoice-send-title" className="text-xl font-bold text-slate-900">
                            שליחת {docLabel}
                        </h2>
                        <p className="mt-1 text-sm text-slate-600">
                            {docLabel} #{step.invoiceId}
                            {step.customerName ? ` — ${step.customerName}` : ''}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={sending}
                        className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                        aria-label="סגור"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <p className="text-sm text-slate-600">
                    {hasCustomerCard
                        ? 'הטלפון נלקח מהחשבונית (ניתן לערוך לפני השליחה).'
                        : 'לקוח מזדמן — הטלפון נלקח מהחשבונית. ניתן לערוך לפני השליחה.'}
                </p>

                <div className="space-y-4">
                    <div>
                        <label className="mb-1 block text-sm font-bold text-slate-600">
                            טלפון (וואטסאפ)
                        </label>
                        <input
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className={`${FIELD_INPUT_CLASS} dir-ltr text-left`}
                            dir="ltr"
                            autoComplete="tel"
                        />
                    </div>
                    <div>
                        <label className="mb-1 block text-sm font-bold text-slate-600">מייל</label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className={`${FIELD_INPUT_CLASS} dir-ltr text-left`}
                            dir="ltr"
                            autoComplete="email"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <button
                        type="button"
                        onClick={() => setSendWhatsApp((v) => !v)}
                        aria-pressed={sendWhatsApp}
                        className={`flex items-center gap-3 rounded-xl border-2 p-3 transition-all ${
                            sendWhatsApp
                                ? 'border-green-500 bg-green-50'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                    >
                        <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                                sendWhatsApp ? 'bg-green-100' : 'bg-slate-100'
                            }`}
                        >
                            <MessageCircle
                                className={`h-5 w-5 ${sendWhatsApp ? 'text-green-600' : 'text-slate-400'}`}
                            />
                        </span>
                        <span
                            className={`flex-1 text-right font-bold ${
                                sendWhatsApp ? 'text-green-700' : 'text-slate-500'
                            }`}
                        >
                            וואטסאפ
                        </span>
                        {sendWhatsApp && <Check className="h-5 w-5 shrink-0 text-green-600" />}
                    </button>

                    <button
                        type="button"
                        onClick={() => setSendEmail((v) => !v)}
                        aria-pressed={sendEmail}
                        className={`flex items-center gap-3 rounded-xl border-2 p-3 transition-all ${
                            sendEmail
                                ? 'border-blue-500 bg-blue-50'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                    >
                        <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                                sendEmail ? 'bg-blue-100' : 'bg-slate-100'
                            }`}
                        >
                            <Mail
                                className={`h-5 w-5 ${sendEmail ? 'text-blue-600' : 'text-slate-400'}`}
                            />
                        </span>
                        <span
                            className={`flex-1 text-right font-bold ${
                                sendEmail ? 'text-blue-700' : 'text-slate-500'
                            }`}
                        >
                            מייל
                        </span>
                        {sendEmail && <Check className="h-5 w-5 shrink-0 text-blue-600" />}
                    </button>
                </div>

                {error && <p className="text-sm font-medium text-red-600">{error}</p>}
                {successMsg && <p className="text-sm font-medium text-green-700">{successMsg}</p>}

                <div className="flex flex-col gap-2 sm:flex-row-reverse">
                    <button
                        type="button"
                        onClick={() => void handleSend()}
                        disabled={sending || (!sendWhatsApp && !sendEmail)}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                        {sending ? (
                            <>
                                <Loader2 className="h-5 w-5 animate-spin" />
                                שולח…
                            </>
                        ) : (
                            'שלח ללקוח'
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={onComplete}
                        disabled={sending}
                        className="flex-1 rounded-xl border-2 border-slate-300 px-4 py-3 font-bold text-slate-700 hover:bg-slate-50"
                    >
                        דלג / סיים
                    </button>
                </div>
            </div>
        </div>
    );
}

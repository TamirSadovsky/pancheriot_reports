'use client';

import { ArrowRight } from 'lucide-react';
import { CustomerSelectionSection } from './components/CustomerSelectionSection';
import { InvoicePaymentModal } from './components/InvoicePaymentModal';
import { InvoiceSendModal } from './components/InvoiceSendModal';
import { OrderLineItemsSection } from './components/OrderLineItemsSection';
import { ShipmentDetailFields } from './components/ShipmentDetailFields';
import { useInvoiceCreateForm } from './hooks/useInvoiceCreateForm';

/** Thin container: hook owns state; sections own presentation. */
export default function CreateInvoicePage() {
    const {
        router,
        clientId,
        catalog,
        customer,
        shipment,
        paymentStep,
        completePaymentFlow,
        openInvoiceSendStep,
        sendStep,
        completeSendFlow,
        lineItems,
        handleSubmit,
        saving,
    } = useInvoiceCreateForm();

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col font-sans" dir="rtl">
            <header className="bg-white shadow-sm p-4 flex justify-between items-center border-b gap-4">
                <button
                    type="button"
                    onClick={() => router.push('/dashboard')}
                    className="flex items-center gap-2 text-slate-700 font-bold hover:bg-slate-100 px-4 py-2 rounded-xl transition-all shrink-0"
                >
                    <ArrowRight className="w-5 h-5" />
                    מסך פתיחה
                </button>
                <h1 className="min-w-0 flex-1 text-center text-xl font-bold text-slate-800">יצירת חשבונית</h1>
                <div className="w-[120px] shrink-0" aria-hidden />
            </header>

            <main className="flex flex-1 flex-col items-center justify-center p-4 md:p-8 pb-16">
                <form
                    className="w-full max-w-2xl space-y-6 bg-gray-50/50 p-8 md:p-10 rounded-[2.5rem] border border-gray-100 shadow-sm"
                    onSubmit={handleSubmit}
                >
                    <CustomerSelectionSection {...customer} />

                    <ShipmentDetailFields {...shipment} />

                    <OrderLineItemsSection {...lineItems} {...catalog} />

                    <div className="space-y-3 pt-4">
                        <button
                            type="submit"
                            disabled={saving}
                            className="w-full h-14 rounded-xl bg-blue-600 text-xl font-bold text-white shadow-md transition-all hover:bg-blue-700 active:scale-[0.98] disabled:opacity-60"
                        >
                            {saving ? 'שומר…' : 'שלח חשבונית'}
                        </button>
                        <button
                            type="button"
                            onClick={() => router.push('/dashboard')}
                            className="w-full h-12 rounded-xl border-2 border-blue-600 bg-white text-lg font-bold text-blue-600 transition hover:bg-blue-50"
                        >
                            חזור
                        </button>
                    </div>
                </form>
            </main>

            {paymentStep && clientId != null && (
                <InvoicePaymentModal
                    clientId={clientId}
                    invoiceId={paymentStep.invoiceId}
                    invoiceTotal={paymentStep.invoiceTotal}
                    customerName={paymentStep.customerName}
                    onSaved={openInvoiceSendStep}
                    onComplete={completePaymentFlow}
                />
            )}

            {sendStep && clientId != null && (
                <InvoiceSendModal
                    clientId={clientId}
                    step={{
                        invoiceId: sendStep.invoiceId,
                        customerId: sendStep.customerId,
                        customerName: sendStep.customerName,
                        originalPhone: sendStep.phone,
                        originalEmail: sendStep.email,
                        phone: sendStep.phone,
                        email: sendStep.email,
                    }}
                    onClose={completeSendFlow}
                    onComplete={completeSendFlow}
                />
            )}
        </div>
    );
}

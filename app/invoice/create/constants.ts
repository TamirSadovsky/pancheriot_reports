/**
 * PaymentType ל-InsertPaymentsHand.
 * CASH/CREDIT נשמרו מהמערכת הישנה (3=אשראי). CHECK/BANK_TRANSFER הם הנחות עבודה.
 */
export const INVOICE_PAYMENT_TYPE = {
    CASH: 1,
    CHECK: 2,
    CREDIT: 3,
    BANK_TRANSFER: 4,
} as const;

/** מחלקות עיצוב משותפות לטופס החשבונית */
export const FIELD_INPUT_CLASS =
    'w-full bg-white border-2 border-gray-200 rounded-xl p-3 text-lg font-medium text-black outline-none transition-all focus:border-slate-800';

export const SELECT_INPUT_CLASS = `${FIELD_INPUT_CLASS} cursor-pointer appearance-none pl-10`;

/**
 * מקסימום תווים להערות פריט (GenerlDes).
 * ב-PDF מחוברים: שם מוצר + רווח + הערות.
 */
export const LINE_NOTES_MAX_LENGTH = 40;

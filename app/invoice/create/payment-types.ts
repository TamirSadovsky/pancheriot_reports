import type { PaymentRowInput } from '../actions';
import { INVOICE_PAYMENT_TYPE } from './constants';

export type PaymentMethod = 'cash' | 'credit' | 'check' | 'transfer';

/** שורת תשלום אחת במודל (לפני שמירה ל-DB). */
export type PaymentEntry = {
    id: string;
    method: PaymentMethod;
    amount: number;
    /** אשראי */
    creditCardName?: string;
    cardNumber?: string;
    numPayCredit?: number;
    /** צ'ק */
    checkNum?: string;
    bank?: string;
    branch?: string;
    accountNum?: string;
    dueDate?: string;
    /** העברה בנקאית */
    reference?: string;
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
    cash: 'מזומן',
    credit: 'אשראי',
    check: "צ'ק",
    transfer: 'העברה בנקאית',
};

export const PAYMENT_METHOD_TO_TYPE: Record<PaymentMethod, number> = {
    cash: INVOICE_PAYMENT_TYPE.CASH,
    credit: INVOICE_PAYMENT_TYPE.CREDIT,
    check: INVOICE_PAYMENT_TYPE.CHECK,
    transfer: INVOICE_PAYMENT_TYPE.BANK_TRANSFER,
};

function toInt(v: unknown): number {
    const n = parseInt(String(v ?? '').replace(/\D/g, ''), 10);
    return Number.isFinite(n) ? n : 0;
}

/** YYYY-MM-DD או Date → DD.MM.YYYY (פורמט ז.פ בחשבונית). */
function formatZpForDb(dueDate: string | undefined): string {
    if (!dueDate?.trim()) return '';
    const text = dueDate.trim();
    const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return `${iso[3]}.${iso[2]}.${iso[1]}`;
    const dmy = text.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})/);
    if (dmy) {
        return `${dmy[1].padStart(2, '0')}.${dmy[2].padStart(2, '0')}.${dmy[3]}`;
    }
    return text.slice(0, 20);
}

/** ממפה PaymentEntry ל-input של שמירת תשלום בשרת. */
export function entryToRowInput(entry: PaymentEntry): PaymentRowInput {
    const base: PaymentRowInput = {
        depositId: 0,
        deposit: 0,
        paymentType: PAYMENT_METHOD_TO_TYPE[entry.method],
        numPayCredit: 0,
        checkNum: 0,
        bankId: 0,
        branchId: 0,
        accountNum: '',
        zp: '',
        creditCardName: '',
        credId: '',
        amount: Math.round(entry.amount * 100) / 100,
    };

    switch (entry.method) {
        case 'credit':
            base.creditCardName = (entry.creditCardName ?? '').slice(0, 20);
            base.credId = (entry.cardNumber ?? '').slice(0, 50);
            base.numPayCredit = entry.numPayCredit && entry.numPayCredit > 0 ? entry.numPayCredit : 1;
            break;
        case 'check':
            base.checkNum = toInt(entry.checkNum);
            base.bankId = toInt(entry.bank);
            base.branchId = toInt(entry.branch);
            base.accountNum = (entry.accountNum ?? '').slice(0, 50);
            base.zp = formatZpForDb(entry.dueDate);
            break;
        case 'transfer':
            base.bankId = toInt(entry.bank);
            base.branchId = toInt(entry.branch);
            base.accountNum = (entry.accountNum || entry.reference || '').slice(0, 50);
            break;
        case 'cash':
        default:
            break;
    }

    return base;
}

/** תיאור קצר של שורת תשלום לרשימה. */
export function entrySummary(entry: PaymentEntry): string {
    switch (entry.method) {
        case 'credit': {
            const parts = [entry.creditCardName, entry.cardNumber && `**** ${entry.cardNumber.slice(-4)}`];
            const pays = entry.numPayCredit && entry.numPayCredit > 1 ? `${entry.numPayCredit} תשלומים` : '';
            return [parts.filter(Boolean).join(' '), pays].filter(Boolean).join(' · ');
        }
        case 'check':
            return [entry.checkNum && `צ'ק ${entry.checkNum}`, entry.bank && `בנק ${entry.bank}`, entry.dueDate]
                .filter(Boolean)
                .join(' · ');
        case 'transfer':
            return entry.reference ? `העברה · ${entry.reference}` : 'העברה בנקאית';
        case 'cash':
        default:
            return 'מזומן';
    }
}

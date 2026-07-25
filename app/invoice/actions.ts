'use server';

import { executeQuery, executeSql } from '@/lib/db';
import {
    AllocationRequestError,
    allocationUserMessage,
    INVOICE_TYPE,
    parseSoftTalkFailure,
    requestAllocationNumber,
    type SoftTalkFailure,
    type SoftTalkInvoiceType,
} from '@/lib/invoice-allocation';
import sql from 'mssql';

function serializeRows(rows: unknown[]): Record<string, unknown>[] {
    if (!Array.isArray(rows)) return [];
    return rows.map((row) => {
        const out: Record<string, unknown> = {};
        if (row && typeof row === 'object') {
            for (const [k, v] of Object.entries(row as Record<string, unknown>)) {
                out[k] = v instanceof Date ? v.toISOString() : v;
            }
        }
        return out;
    });
}

export async function findCustFromCar(clientId: number, carNum: string) {
    const trimmed = carNum?.trim() ?? '';
    if (!trimmed) {
        return { success: false as const, message: 'הזן מספר רכב', rows: [] as Record<string, unknown>[] };
    }
    try {
        const result = (await executeQuery('FindCustFromCar', [
            { name: 'CarNum', type: sql.NVarChar(50), value: trimmed },
            { name: 'ClientID', type: sql.Int, value: clientId },
        ])) as { recordsets?: unknown[][] };
        const raw = result.recordsets?.[0] ?? [];
        return { success: true as const, rows: serializeRows(raw) };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('findCustFromCar:', msg);
        return { success: false as const, message: msg, rows: [] as Record<string, unknown>[] };
    }
}

/** FindCategories sometimes returns the same GroupId twice (e.g. ClientID 7) — keep first. */
function dedupeCategoriesByGroupId(rows: Record<string, unknown>[]): Record<string, unknown>[] {
    const seen = new Set<string>();
    return rows.filter((row) => {
        const id = String(row.GroupId ?? '').trim();
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
    });
}

export async function findCategories(clientId: number) {
    try {
        const result = (await executeQuery('FindCategories', [
            { name: 'ClientID', type: sql.Int, value: clientId },
        ])) as { recordsets?: unknown[][] };
        const raw = result.recordsets?.[0] ?? [];
        return { success: true as const, rows: dedupeCategoriesByGroupId(serializeRows(raw)) };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('findCategories:', msg);
        return { success: false as const, message: msg, rows: [] as Record<string, unknown>[] };
    }
}

export async function findItemList(clientId: number, groupId: number) {
    try {
        const result = (await executeQuery('FindItemListNew', [
            { name: 'ClientID', type: sql.Int, value: clientId },
            { name: 'GroupId', type: sql.Int, value: groupId },
        ])) as { recordsets?: unknown[][] };
        const raw = result.recordsets?.[0] ?? [];
        return { success: true as const, rows: serializeRows(raw) };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('findItemList:', msg);
        return { success: false as const, message: msg, rows: [] as Record<string, unknown>[] };
    }
}

export async function findManufacturers(clientId: number) {
    try {
        const result = (await executeQuery('FindMenufacturers', [
            { name: 'ClientID', type: sql.Int, value: clientId },
        ])) as { recordsets?: unknown[][] };
        const raw = result.recordsets?.[0] ?? [];
        return { success: true as const, rows: serializeRows(raw) };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('findManufacturers:', msg);
        return { success: false as const, message: msg, rows: [] as Record<string, unknown>[] };
    }
}

/** רשימת הבנקים (BankID, BankName) — לבחירת בנק בתשלום בצ'קים. */
export async function getBanksList() {
    try {
        const result = (await executeQuery('BanksList', [])) as { recordsets?: unknown[][] };
        const raw = result.recordsets?.[0] ?? [];
        return { success: true as const, rows: serializeRows(raw) };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('getBanksList:', msg);
        return { success: false as const, message: msg, rows: [] as Record<string, unknown>[] };
    }
}

/** חשבונות הבנק של הלקוח (MyBanks) — לבחירה בהעברה בנקאית. */
export async function getClientBanksList(clientId: number) {
    try {
        const result = (await executeQuery('ClientBanksList', [
            { name: 'ClientID', type: sql.Int, value: clientId },
        ])) as { recordsets?: unknown[][] };
        const raw = result.recordsets?.[0] ?? [];
        return { success: true as const, rows: serializeRows(raw) };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('getClientBanksList:', msg);
        return { success: false as const, message: msg, rows: [] as Record<string, unknown>[] };
    }
}

/** כרטיסי האשראי של הלקוח (CreditCards) — לבחירה בתשלום באשראי. */
export async function getClientCreditCardsList(clientId: number) {
    try {
        const result = (await executeQuery('ClientCreditCardsList', [
            { name: 'ClientID', type: sql.Int, value: clientId },
        ])) as { recordsets?: unknown[][] };
        const raw = result.recordsets?.[0] ?? [];
        return { success: true as const, rows: serializeRows(raw) };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('getClientCreditCardsList:', msg);
        return { success: false as const, message: msg, rows: [] as Record<string, unknown>[] };
    }
}

/** חיפוש צמיגים במלאי (שרת). */
export async function findTsmigimList(
    clientId: number,
    manufacturerName: string,
    wide: number | null,
    hatach: number | null,
    hight: number | null,
    caseInfo: string,
    withZeroML: number,
) {
    const mfr = manufacturerName?.trim() ?? '';
    try {
        const params: { name: string; type: sql.ISqlType; value: unknown }[] = [
            { name: 'ClientID', type: sql.Int(), value: clientId },
            { name: 'MenufacturerName', type: sql.NVarChar(30), value: (mfr || '%%').slice(0, 30) },
            { name: 'Wide', type: sql.Float(), value: wide ?? 0 },
            { name: 'Hatach', type: sql.Float(), value: hatach ?? 0 },
            { name: 'Hight', type: sql.Float(), value: hight ?? 0 },
            { name: 'CaseInfo', type: sql.NVarChar(3), value: caseInfo.slice(0, 3) },
            { name: 'WithZeroML', type: sql.Int(), value: withZeroML },
        ];
        const result = (await executeQuery('FindTsmigimListNew', params)) as { recordsets?: unknown[][] };
        const raw = result.recordsets?.[0] ?? [];
        return { success: true as const, rows: serializeRows(raw) };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('findTsmigimList:', msg);
        return { success: false as const, message: msg, rows: [] as Record<string, unknown>[] };
    }
}

export type InsertInvoiceMainHandParams = {
    clientId: number;
    date: string;
    time: string;
    customerId: number;
    customerName: string;
    carNum: string;
    kil: string;
    typeOfCar: string;
    comments: string;
    workerId: number;
    workerName: string;
    numPayCredit: string;
    phoneN: string;
    confirmationNumber: string;
    confirmationNumber9: string;
    depId: number;
};

/**
 * שומר כותרת חשבונית. הפרוצדורה מקצה את מספר החשבונית (InvoiceID) פנימית
 * (MAX+1 בתוך טרנזקציה) ומחזירה אותו כ-InvID — משתמשים בו לשמירת השורות והתשלומים.
 */
export async function insertInvoiceMainHand(p: InsertInvoiceMainHandParams) {
    try {
        const result = (await executeQuery('InsertInvoiceMainHand', [
            { name: 'ClientID', type: sql.Int(), value: p.clientId },
            { name: 'Date', type: sql.NVarChar(10), value: p.date.slice(0, 10) },
            { name: 'Time', type: sql.NVarChar(10), value: p.time.slice(0, 10) },
            { name: 'CustomerID', type: sql.Int(), value: p.customerId },
            { name: 'CostomerName', type: sql.NVarChar(50), value: p.customerName.slice(0, 50) },
            { name: 'CarNum', type: sql.NVarChar(50), value: p.carNum.slice(0, 50) },
            { name: 'Kil', type: sql.NVarChar(20), value: p.kil.slice(0, 20) },
            { name: 'TypeOfCar', type: sql.NVarChar(40), value: p.typeOfCar.slice(0, 40) },
            { name: 'Comments', type: sql.NVarChar(255), value: p.comments.slice(0, 255) },
            { name: 'WorkerID', type: sql.SmallInt(), value: p.workerId },
            { name: 'WorkerName', type: sql.NVarChar(25), value: p.workerName.slice(0, 25) },
            { name: 'NumPayCredit', type: sql.NVarChar(50), value: p.numPayCredit.slice(0, 50) },
            { name: 'PhoneN', type: sql.NVarChar(50), value: p.phoneN.slice(0, 50) },
            { name: 'ConfirmationNumber', type: sql.NVarChar(50), value: p.confirmationNumber.slice(0, 50) },
            { name: 'ConfirmationNumber9', type: sql.NVarChar(50), value: p.confirmationNumber9.slice(0, 50) },
            { name: 'DepID', type: sql.Int(), value: p.depId },
        ])) as { recordset?: Array<{ InvID?: number }> };
        const invoiceId = Number(result.recordset?.[0]?.InvID);
        if (!Number.isFinite(invoiceId) || invoiceId <= 0) {
            return { success: false as const, message: 'הפרוצדורה לא החזירה מספר חשבונית' };
        }
        return { success: true as const, invoiceId };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('insertInvoiceMainHand:', msg);
        return { success: false as const, message: msg };
    }
}

export type InsertCreditInvoiceMainHandParams = {
    clientId: number;
    date: string;
    time: string;
    typeId?: number;
    customerId: number;
    internalId?: number;
    customerName: string;
    address?: string;
    carNum: string;
    driverName?: string;
    comments: string;
    signture?: string;
    workerId: number;
    workerName: string;
    typeOfCar: string;
    bodyNum?: string;
    kil: string;
    phoneN: string;
    confirmationNumber: string;
    confirmationNumber9: string;
    depId: number;
};

/**
 * שומר כותרת חשבונית מס (CreditInvoiceMainHand). הפרוצדורה מקצה את מספר החשבונית
 * (InvoiceID = MAX+1 לפי ClientID) ומחזירה אותו כ-InvID.
 */
export async function insertCreditInvoiceMainHand(p: InsertCreditInvoiceMainHandParams) {
    try {
        const result = (await executeQuery('InsertCreditInvoiceMainHand', [
            { name: 'ClientID', type: sql.Int(), value: p.clientId },
            { name: 'Date', type: sql.NVarChar(10), value: p.date.slice(0, 10) },
            { name: 'Time', type: sql.NVarChar(10), value: p.time.slice(0, 10) },
            { name: 'TypeID', type: sql.Int(), value: p.typeId ?? 0 },
            { name: 'CustomerID', type: sql.Int(), value: p.customerId },
            { name: 'InternalID', type: sql.Int(), value: p.internalId ?? 0 },
            { name: 'CostomerName', type: sql.NVarChar(50), value: p.customerName.slice(0, 50) },
            { name: 'Address', type: sql.NVarChar(255), value: (p.address ?? '').slice(0, 255) },
            { name: 'CarNum', type: sql.NVarChar(50), value: p.carNum.slice(0, 50) },
            { name: 'DriverName', type: sql.NVarChar(40), value: (p.driverName ?? '').slice(0, 40) },
            { name: 'Comments', type: sql.NVarChar(255), value: p.comments.slice(0, 255) },
            { name: 'Signture', type: sql.NVarChar(255), value: (p.signture ?? '').slice(0, 255) },
            { name: 'WorkerID', type: sql.Int(), value: p.workerId },
            { name: 'WorkerName', type: sql.NVarChar(25), value: p.workerName.slice(0, 25) },
            { name: 'TypeOfCar', type: sql.NVarChar(40), value: p.typeOfCar.slice(0, 40) },
            { name: 'BodyNum', type: sql.NVarChar(25), value: (p.bodyNum ?? '').slice(0, 25) },
            { name: 'Kil', type: sql.NVarChar(20), value: p.kil.slice(0, 20) },
            { name: 'PhoneN', type: sql.NChar(50), value: p.phoneN.slice(0, 50) },
            { name: 'ConfirmationNumber', type: sql.NChar(50), value: p.confirmationNumber.slice(0, 50) },
            { name: 'ConfirmationNumber9', type: sql.NChar(50), value: p.confirmationNumber9.slice(0, 50) },
            { name: 'DepID', type: sql.Int(), value: p.depId },
        ])) as { recordset?: Array<{ InvID?: number }> };
        const invoiceId = Number(result.recordset?.[0]?.InvID);
        if (!Number.isFinite(invoiceId) || invoiceId <= 0) {
            return { success: false as const, message: 'הפרוצדורה לא החזירה מספר חשבונית מס' };
        }
        return { success: true as const, invoiceId };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('insertCreditInvoiceMainHand:', msg);
        return { success: false as const, message: msg };
    }
}

/**
 * מוסיף את כותרת חשבונית המס לטבלת CreditInvoiceMain (הגרסה הלא-Hand),
 * עם מספר החשבונית שהתקבל מהפרוצדורה ה-Hand.
 */
export async function insertCreditInvoiceMain(
    p: InsertCreditInvoiceMainHandParams & { invoiceId: number },
) {
    try {
        await executeQuery('InsertCreditInvoiceMain', [
            { name: 'ClientID', type: sql.Int(), value: p.clientId },
            { name: 'InvoiceID', type: sql.Int(), value: p.invoiceId },
            { name: 'Date', type: sql.NVarChar(10), value: p.date.slice(0, 10) },
            { name: 'Time', type: sql.NVarChar(10), value: p.time.slice(0, 10) },
            { name: 'TypeID', type: sql.Int(), value: p.typeId ?? 0 },
            { name: 'CustomerID', type: sql.Int(), value: p.customerId },
            { name: 'InternalID', type: sql.Int(), value: p.internalId ?? 0 },
            { name: 'CostomerName', type: sql.NVarChar(50), value: p.customerName.slice(0, 50) },
            { name: 'Address', type: sql.NVarChar(255), value: (p.address ?? '').slice(0, 255) },
            { name: 'CarNum', type: sql.NVarChar(50), value: p.carNum.slice(0, 50) },
            { name: 'DriverName', type: sql.NVarChar(40), value: (p.driverName ?? '').slice(0, 40) },
            { name: 'Comments', type: sql.NVarChar(255), value: p.comments.slice(0, 255) },
            { name: 'Signture', type: sql.NVarChar(255), value: (p.signture ?? '').slice(0, 255) },
            { name: 'WorkerID', type: sql.Int(), value: p.workerId },
            { name: 'WorkerName', type: sql.NVarChar(25), value: p.workerName.slice(0, 25) },
            { name: 'TypeOfCar', type: sql.NVarChar(40), value: p.typeOfCar.slice(0, 40) },
            { name: 'BodyNum', type: sql.NVarChar(25), value: (p.bodyNum ?? '').slice(0, 25) },
            { name: 'Kil', type: sql.NVarChar(20), value: p.kil.slice(0, 20) },
            { name: 'PhoneN', type: sql.NChar(50), value: p.phoneN.slice(0, 50) },
            { name: 'ConfirmationNumber', type: sql.NChar(50), value: p.confirmationNumber.slice(0, 50) },
            { name: 'ConfirmationNumber9', type: sql.NChar(50), value: p.confirmationNumber9.slice(0, 50) },
            { name: 'DepID', type: sql.Int(), value: p.depId },
        ]);
        return { success: true as const };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('insertCreditInvoiceMain:', msg);
        return { success: false as const, message: msg };
    }
}

/**
 * שומר את כותרת חשבונית המס בשתי הטבלאות: תחילה ה-Hand (מקצה מספר ומחזיר אותו),
 * ואז ה-Main עם אותו מספר. מחזיר את מספר החשבונית שנוצר.
 */
export async function saveCreditInvoiceHeader(p: InsertCreditInvoiceMainHandParams) {
    const handRes = await insertCreditInvoiceMainHand(p);
    if (!handRes.success) return handRes;
    const mainRes = await insertCreditInvoiceMain({ ...p, invoiceId: handRes.invoiceId });
    if (!mainRes.success) return { success: false as const, message: mainRes.message };
    return { success: true as const, invoiceId: handRes.invoiceId };
}

export type InsertCreditInvoiceLineParams = {
    clientId: number;
    invoiceId: number;
    workTypeId: number;
    generlDes: string;
    desId: number;
    barCode: string;
    item: string;
    itemId: number;
    quantities: number;
    basePrice: number;
    discount: number;
    price: number;
    totalPrice: number;
    vat: number;
    vatRate: number;
    manufactId: number;
    workType?: number;
    wearhouseNum: number;
    w1Id: number;
    w1Des: string;
    w2Id: number;
    w2Des: string;
};

async function runCreditInvoiceLine(
    procName: 'InsertCreditInvoice' | 'InsertCreditInvoiceHand',
    p: InsertCreditInvoiceLineParams,
) {
    await executeQuery(procName, [
        { name: 'ClientID', type: sql.Int(), value: p.clientId },
        { name: 'InvoiceID', type: sql.Int(), value: p.invoiceId },
        { name: 'WorkTypeID', type: sql.Int(), value: p.workTypeId },
        { name: 'GenerlDes', type: sql.NVarChar(100), value: p.generlDes.slice(0, 100) },
        { name: 'DesID', type: sql.Int(), value: p.desId },
        { name: 'BarCode', type: sql.NVarChar(20), value: p.barCode.slice(0, 20) },
        { name: 'Item', type: sql.NVarChar(100), value: p.item.slice(0, 100) },
        { name: 'ItemID', type: sql.Int(), value: p.itemId },
        { name: 'Quntities', type: sql.SmallInt(), value: p.quantities },
        { name: 'BasePrice', type: sql.Float(), value: p.basePrice },
        { name: 'Discount', type: sql.Float(), value: p.discount },
        { name: 'Price', type: sql.Float(), value: p.price },
        { name: 'TotalPrice', type: sql.Float(), value: p.totalPrice },
        { name: 'Vat', type: sql.Float(), value: p.vat },
        { name: 'VatRate', type: sql.Real(), value: p.vatRate },
        { name: 'ManufactID', type: sql.Int(), value: p.manufactId },
        { name: 'WorkType', type: sql.Int(), value: p.workType ?? 0 },
        { name: 'WearhouseNum', type: sql.Int(), value: p.wearhouseNum },
        { name: 'W1ID', type: sql.Int(), value: p.w1Id },
        { name: 'W1Des', type: sql.NVarChar(100), value: p.w1Des.slice(0, 100) },
        { name: 'W2ID', type: sql.Int(), value: p.w2Id },
        { name: 'W2Des', type: sql.NVarChar(100), value: p.w2Des.slice(0, 100) },
    ]);
}

/** שומר שורת חשבונית מס בשתי הטבלאות: CreditInvoiceHand + CreditInvoice. */
export async function saveCreditInvoiceLine(p: InsertCreditInvoiceLineParams) {
    try {
        await runCreditInvoiceLine('InsertCreditInvoiceHand', p);
        await runCreditInvoiceLine('InsertCreditInvoice', p);
        return { success: true as const };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('saveCreditInvoiceLine:', msg);
        return { success: false as const, message: msg };
    }
}

export type InsertInvoiceResiptHandParams = {
    clientId: number;
    invoiceId: number;
    workTypeId: number;
    generlDes: string;
    desId: number;
    barCode: string;
    item: string;
    itemId: number;
    quantities: number;
    basePrice: number;
    discount: number;
    price: number;
    totalPrice: number;
    vat: number;
    vatRate: number;
    manufactId: number;
    wearhouseNum: number;
    w1Id: number;
    w1Des: string;
    w2Id: number;
    w2Des: string;
};

export async function insertInvoiceResiptHand(p: InsertInvoiceResiptHandParams) {
    try {
        await executeQuery('InsertInvoiceResiptHand', [
            { name: 'ClientID', type: sql.Int(), value: p.clientId },
            { name: 'InvoiceID', type: sql.Int(), value: p.invoiceId },
            { name: 'WorkTypeID', type: sql.Int(), value: p.workTypeId },
            { name: 'GenerlDes', type: sql.NVarChar(100), value: p.generlDes.slice(0, 100) },
            { name: 'DesID', type: sql.Int(), value: p.desId },
            { name: 'BarCode', type: sql.NVarChar(20), value: p.barCode.slice(0, 20) },
            { name: 'Item', type: sql.NVarChar(100), value: p.item.slice(0, 100) },
            { name: 'ItemID', type: sql.Int(), value: p.itemId },
            { name: 'Quntities', type: sql.SmallInt(), value: p.quantities },
            { name: 'BasePrice', type: sql.Float(), value: p.basePrice },
            { name: 'Discount', type: sql.Float(), value: p.discount },
            { name: 'Price', type: sql.Float(), value: p.price },
            { name: 'TotalPrice', type: sql.Float(), value: p.totalPrice },
            { name: 'Vat', type: sql.Float(), value: p.vat },
            { name: 'VatRate', type: sql.Real(), value: p.vatRate },
            { name: 'ManufactID', type: sql.Int(), value: p.manufactId },
            { name: 'WearhouseNum', type: sql.Int(), value: p.wearhouseNum },
            { name: 'W1ID', type: sql.Int(), value: p.w1Id },
            { name: 'W1Des', type: sql.NVarChar(100), value: p.w1Des.slice(0, 100) },
            { name: 'W2ID', type: sql.Int(), value: p.w2Id },
            { name: 'W2Des', type: sql.NVarChar(100), value: p.w2Des.slice(0, 100) },
        ]);
        return { success: true as const };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('insertInvoiceResiptHand:', msg);
        return { success: false as const, message: msg };
    }
}

export type InsertPaymentsHandParams = {
    clientId: number;
    invoiceId: number;
    depositId: number;
    deposit: number;
    depositDate: Date;
    paymentType: number;
    numPayCredit: number;
    checkNum: number;
    bankId: number;
    branchId: number;
    accountNum: string;
    zp: string;
    creditCardName: string;
    credId: string;
    amount: number;
};

// CredPayId לא נשלח — ה-PROCEDURE מחשב אותו פנימית (MAX+1).
export async function insertPaymentsHand(p: InsertPaymentsHandParams) {
    try {
        await executeQuery('InsertPaymentsHand', [
            { name: 'ClientID', type: sql.Int(), value: p.clientId },
            { name: 'InvoiceID', type: sql.Int(), value: p.invoiceId },
            { name: 'DepositID', type: sql.Int(), value: p.depositId },
            { name: 'Deposit', type: sql.TinyInt(), value: p.deposit },
            { name: 'DepositDate', type: sql.DateTime(), value: p.depositDate },
            { name: 'PaymentType', type: sql.SmallInt(), value: p.paymentType },
            { name: 'NumPayCredit', type: sql.Int(), value: p.numPayCredit },
            { name: 'CheckNum', type: sql.Int(), value: p.checkNum },
            { name: 'BankID', type: sql.SmallInt(), value: p.bankId },
            { name: 'BranchID', type: sql.Int(), value: p.branchId },
            { name: 'AccountNum', type: sql.NVarChar(50), value: p.accountNum.slice(0, 50) },
            { name: 'ZP', type: sql.NVarChar(20), value: String(p.zp ?? '').slice(0, 20) },
            { name: 'CreditCardName', type: sql.NVarChar(20), value: p.creditCardName.slice(0, 20) },
            { name: 'CredId', type: sql.NVarChar(50), value: p.credId.slice(0, 50) },
            { name: 'Amount', type: sql.Float(), value: p.amount },
        ]);
        return { success: true as const };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('insertPaymentsHand:', msg);
        return { success: false as const, message: msg };
    }
}

/** שורת תשלום בודדת לשליחה מהמודל (ללא clientId/invoiceId — מצורפים בשרת). */
export type PaymentRowInput = Omit<InsertPaymentsHandParams, 'clientId' | 'invoiceId' | 'depositDate'> & {
    /** תאריך הפקדה כ-ISO (Server Action לא מקבל אובייקט Date בבטחה) */
    depositDateIso?: string;
};

/** שומר את כל שורות התשלום עבור חשבונית אחת — כל שורה = רשומה ב-PaymentsHand. */
export async function savePaymentsForInvoice(
    clientId: number,
    invoiceId: number,
    rows: PaymentRowInput[],
): Promise<{ success: true } | { success: false; message: string }> {
    if (!Array.isArray(rows) || rows.length === 0) {
        return { success: false, message: 'אין שורות תשלום לשמירה' };
    }
    try {
        for (const r of rows) {
            const res = await insertPaymentsHand({
                clientId,
                invoiceId,
                depositId: r.depositId ?? 0,
                deposit: r.deposit ?? 0,
                depositDate: r.depositDateIso ? new Date(r.depositDateIso) : new Date(),
                paymentType: r.paymentType,
                numPayCredit: r.numPayCredit ?? 0,
                checkNum: r.checkNum ?? 0,
                bankId: r.bankId ?? 0,
                branchId: r.branchId ?? 0,
                accountNum: r.accountNum ?? '',
                zp: r.zp ?? '',
                creditCardName: r.creditCardName ?? '',
                credId: r.credId ?? '',
                amount: r.amount,
            });
            if (!res.success) return { success: false, message: res.message };
        }
        return { success: true };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('savePaymentsForInvoice:', msg);
        return { success: false, message: msg };
    }
}

/** טוקן Soft-Talk + ח.פ של הפנצריה (מפיק החשבונית) מ-ClientsList. */
export async function getClientAllocationCredentials(clientId: number): Promise<
    | { success: true; token: string; issuerVatNumber: number }
    | { success: false; message: string }
> {
    try {
        const result = await executeSql(
            `SELECT [Token], [CompID] FROM [dbo].[ClientsList] WHERE [ClientID] = @ClientID`,
            [{ name: 'ClientID', type: sql.Int(), value: clientId }],
        );
        const row = result.recordset?.[0] as { Token?: unknown; CompID?: unknown } | undefined;
        if (!row) {
            return { success: false, message: `לא נמצא ClientsList עבור ClientID=${clientId}` };
        }
        const token = String(row.Token ?? '').trim();
        if (!token) {
            return { success: false, message: 'חסר טוקן הקצאה ללקוח (ClientsList.Token)' };
        }
        const issuerVatNumber = Number(String(row.CompID ?? '').replace(/\D/g, ''));
        if (!Number.isFinite(issuerVatNumber) || issuerVatNumber <= 0) {
            return { success: false, message: 'חסר ח.פ תקין למפיק החשבונית (ClientsList.CompID)' };
        }
        return { success: true, token, issuerVatNumber };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('getClientAllocationCredentials:', msg);
        return { success: false, message: msg };
    }
}

async function persistConfirmationNumbers(params: {
    clientId: number;
    invoiceId: number;
    confirmationNumber: string;
    confirmationNumber9: string;
    docType: 'invoice' | 'taxInvoice';
}): Promise<void> {
    const { clientId, invoiceId, confirmationNumber, confirmationNumber9, docType } = params;
    const sqlParams = [
        { name: 'ClientID', type: sql.Int(), value: clientId },
        { name: 'InvoiceID', type: sql.Int(), value: invoiceId },
        { name: 'ConfirmationNumber', type: sql.NVarChar(50), value: confirmationNumber.slice(0, 50) },
        {
            name: 'ConfirmationNumber9',
            type: sql.NVarChar(50),
            value: confirmationNumber9.slice(0, 50),
        },
    ];

    if (docType === 'taxInvoice') {
        await executeSql(
            `UPDATE [dbo].[CreditInvoiceMainHand]
             SET [ConfirmationNumber] = @ConfirmationNumber,
                 [ConfirmationNumber9] = @ConfirmationNumber9
             WHERE [ClientID] = @ClientID AND [InvoiceID] = @InvoiceID`,
            sqlParams,
        );
        await executeSql(
            `UPDATE [dbo].[CreditInvoiceMain]
             SET [ConfirmationNumber] = @ConfirmationNumber,
                 [ConfirmationNumber9] = @ConfirmationNumber9
             WHERE [ClientID] = @ClientID AND [InvoiceID] = @InvoiceID`,
            sqlParams,
        );
        return;
    }

    await executeSql(
        `UPDATE [dbo].[InvoiceMainHand]
         SET [ConfirmationNumber] = @ConfirmationNumber,
             [ConfirmationNumber9] = @ConfirmationNumber9
         WHERE [ClientID] = @ClientID AND [InvoiceID] = @InvoiceID`,
        sqlParams,
    );
}

export type RequestAndSaveAllocationParams = {
    clientId: number;
    invoiceId: number;
    /** 'invoice' → 320 | 'taxInvoice' → 305 */
    docType: 'invoice' | 'taxInvoice';
    customerVatNumber: number;
    customerName: string;
    /** YYYY-MM-DD */
    invoiceDate: string;
    /** סכום שורות לפני מע"מ */
    linesNetTotal: number;
};

/**
 * מבקש מספר הקצאה מ-Soft-Talk ושומר:
 * 17 ספרות ראשונות → ConfirmationNumber
 * 9 ספרות אחרונות → ConfirmationNumber9
 *
 * בכל כישלון — נשמרת רשומה ב-[Failed_invoices] ומוחזרת הודעה למשתמש.
 */
export async function requestAndSaveAllocation(params: RequestAndSaveAllocationParams): Promise<
    | { success: true; confirmationNumber: string; confirmationNumber9: string; full: string }
    | { success: false; message: string }
> {
    const invoiceType: SoftTalkInvoiceType =
        params.docType === 'taxInvoice' ? INVOICE_TYPE.TAX_DEBIT : INVOICE_TYPE.RECEIPT;

    try {
        const creds = await getClientAllocationCredentials(params.clientId);
        if (!creds.success) {
            await insertFailedInvoice({
                clientId: params.clientId,
                invoiceId: params.invoiceId,
                invoiceType,
                errorId: 0,
                errorDes: creds.message,
            });
            return {
                success: false,
                message: 'לא נוצר מספר הקצאה עקב שגיאה',
            };
        }

        const split = await requestAllocationNumber({
            token: creds.token,
            invoiceId: params.invoiceId,
            invoiceType,
            issuerVatNumber: creds.issuerVatNumber,
            customerVatNumber: params.customerVatNumber,
            customerName: params.customerName,
            invoiceDate: params.invoiceDate,
            linesNetTotal: params.linesNetTotal,
        });

        await persistConfirmationNumbers({
            clientId: params.clientId,
            invoiceId: params.invoiceId,
            confirmationNumber: split.confirmationNumber,
            confirmationNumber9: split.confirmationNumber9,
            docType: params.docType,
        });

        return {
            success: true,
            confirmationNumber: split.confirmationNumber,
            confirmationNumber9: split.confirmationNumber9,
            full: split.full,
        };
    } catch (e: unknown) {
        const failure: SoftTalkFailure =
            e instanceof AllocationRequestError
                ? e.failure
                : parseSoftTalkFailure(null, e instanceof Error ? e.message : String(e));

        console.error('requestAndSaveAllocation:', failure.errorDes);
        await insertFailedInvoice({
            clientId: params.clientId,
            invoiceId: params.invoiceId,
            invoiceType,
            errorId: failure.errorId,
            errorDes: failure.errorDes,
        });
        return { success: false, message: allocationUserMessage(failure) };
    }
}

/** שומר שגיאת הקצאה/חשבונית ב-Failed_invoices (כל השדות int חוץ מ-ErrorDes). */
async function insertFailedInvoice(params: {
    clientId: number;
    invoiceId: number;
    invoiceType: number;
    errorId: number;
    errorDes: string;
}): Promise<void> {
    try {
        await executeSql(
            `INSERT INTO [dbo].[Failed_invoices]
                ([ClientID], [InvoiceID], [InvoiceType], [ErrorID], [ErrorDes])
             VALUES
                (@ClientID, @InvoiceID, @InvoiceType, @ErrorID, @ErrorDes)`,
            [
                { name: 'ClientID', type: sql.Int(), value: params.clientId },
                { name: 'InvoiceID', type: sql.Int(), value: params.invoiceId },
                { name: 'InvoiceType', type: sql.Int(), value: params.invoiceType },
                { name: 'ErrorID', type: sql.Int(), value: params.errorId },
                {
                    name: 'ErrorDes',
                    type: sql.NVarChar(500),
                    value: (params.errorDes || 'Unknown error').slice(0, 500),
                },
            ],
        );
    } catch (e: unknown) {
        console.error(
            'insertFailedInvoice:',
            e instanceof Error ? e.message : e,
        );
    }
}

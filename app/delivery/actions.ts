'use server';

import { executeQuery } from '@/lib/db';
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

export async function findCustList(clientId: number, name: string) {
    const trimmed = name?.trim() ?? '';
    if (!trimmed) {
        return { success: false as const, message: 'הזן שם לחיפוש', rows: [] as Record<string, unknown>[] };
    }
    const nameParam = `%${trimmed}%`;
    try {
        const result = (await executeQuery('FindCustList', [
            { name: 'Name', type: sql.NVarChar(150), value: nameParam },
            { name: 'ClientID', type: sql.Int, value: clientId },
        ])) as { recordsets?: unknown[][] };
        const raw = result.recordsets?.[0] ?? [];
        return { success: true as const, rows: serializeRows(raw) };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('findCustList:', msg);
        return { success: false as const, message: msg, rows: [] as Record<string, unknown>[] };
    }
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

/**
 * כותרת תעודת משלוח / Marketing — שורה אחת ב-MarketingMainHand (לא שורות הפריטים).
 * InternalID / InternalNum: מזהה פנימי של הלקוח אצל הפנצריה (למשל 1000), לא בהכרח אוטו־אינקרמנט.
 * שורות הפריטים נשמרות בנפרד דרך insertMarketingHand → MarketingHand.
 */
export type InsertMarketingMainHandParams = {
    clientId: number;
    typeId: number;
    date: string;
    time: string;
    customerId: number;
    internalId: number;
    customerName: string;
    internalNum: string;
    carNum: string;
    orderNum: string;
    kil: string;
    typeOfCar: string;
    driverName: string;
    comments: string;
    signature: string;
    workerId: number;
    workerName: string;
    closeItem: number;
    invoiced: number;
    invoicedDate: string;
    bodyNum: string;
    phoneN: string;
    scanLink: string;
};

/**
 * שומר כותרת תעודת משלוח. הפרוצדורה מקצה את מספר התעודה (ShipmentID) פנימית
 * (MAX+1 בתוך טרנזקציה) ומחזירה אותו כ-ShipID — משתמשים בו לשמירת השורות.
 */
export async function insertMarketingMainHand(p: InsertMarketingMainHandParams) {
    try {
        const result = (await executeQuery('InsertMarketingMainHand', [
            { name: 'ClientID', type: sql.Int, value: p.clientId },
            { name: 'TypeID', type: sql.Int, value: p.typeId },
            { name: 'Date', type: sql.NVarChar(10), value: p.date },
            { name: 'Time', type: sql.NVarChar(10), value: p.time },
            { name: 'CustomerID', type: sql.Int, value: p.customerId },
            { name: 'InternalID', type: sql.Int, value: p.internalId },
            { name: 'CostomerName', type: sql.NVarChar(50), value: p.customerName.slice(0, 50) },
            { name: 'InternalNum', type: sql.NVarChar(50), value: p.internalNum.slice(0, 50) },
            { name: 'CarNum', type: sql.NVarChar(50), value: p.carNum.slice(0, 50) },
            { name: 'OrderNum', type: sql.NVarChar(50), value: p.orderNum.slice(0, 50) },
            { name: 'Kil', type: sql.NVarChar(20), value: p.kil.slice(0, 20) },
            { name: 'TypeOfCar', type: sql.NVarChar(40), value: p.typeOfCar.slice(0, 40) },
            { name: 'DriverName', type: sql.NVarChar(40), value: p.driverName.slice(0, 40) },
            { name: 'Comments', type: sql.NVarChar(255), value: p.comments.slice(0, 255) },
            { name: 'Signture', type: sql.NVarChar(255), value: p.signature.slice(0, 255) },
            { name: 'WorkerID', type: sql.Int, value: p.workerId },
            { name: 'WorkerName', type: sql.NVarChar(25), value: p.workerName.slice(0, 25) },
            { name: 'CloseItem', type: sql.Int, value: p.closeItem },
            { name: 'Invoiced', type: sql.Int, value: p.invoiced },
            { name: 'InvoicedDate', type: sql.NVarChar(10), value: p.invoicedDate.slice(0, 10) },
            { name: 'BodyNum', type: sql.NVarChar(25), value: p.bodyNum.slice(0, 25) },
            { name: 'PhoneN', type: sql.NVarChar(50), value: p.phoneN.slice(0, 50) },
            { name: 'ScanLink', type: sql.NVarChar(500), value: p.scanLink.slice(0, 500) },
        ])) as { recordset?: Array<{ ShipID?: number }> };
        const shipmentId = Number(result.recordset?.[0]?.ShipID);
        if (!Number.isFinite(shipmentId) || shipmentId <= 0) {
            return { success: false as const, message: 'הפרוצדורה לא החזירה מספר תעודה' };
        }
        return { success: true as const, shipmentId };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('insertMarketingMainHand:', msg);
        return { success: false as const, message: msg };
    }
}

/** גוף התעודה — שורת פריט אחת ב-MarketingHand; קשור לכותרת באותו ShipmentID + ClientID */
export type InsertMarketingHandParams = {
    clientId: number;
    shipmentId: number;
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
    manufactId: number;
    workType: number;
    wearhouseNum: number;
    w1Id: number;
    w1Des: string;
    w2Id: number;
    w2Des: string;
};

/** סדר ערכים תואם לעמודות: ... TotalPrice, ManufactID, WorkType, WearhouseNum, ... */
export async function insertMarketingHand(p: InsertMarketingHandParams) {
    try {
        await executeQuery('InsertMarketingHand', [
            { name: 'ClientID', type: sql.Int, value: p.clientId },
            { name: 'ShipmentID', type: sql.Int, value: p.shipmentId },
            { name: 'WorkTypeID', type: sql.Int, value: p.workTypeId },
            { name: 'GenerlDes', type: sql.NVarChar(100), value: p.generlDes.slice(0, 100) },
            { name: 'DesID', type: sql.Int, value: p.desId },
            { name: 'BarCode', type: sql.NVarChar(20), value: p.barCode.slice(0, 20) },
            { name: 'Item', type: sql.NVarChar(100), value: p.item.slice(0, 100) },
            { name: 'ItemID', type: sql.Int, value: p.itemId },
            { name: 'Quntities', type: sql.SmallInt, value: p.quantities },
            { name: 'BasePrice', type: sql.Float, value: p.basePrice },
            { name: 'Discount', type: sql.Float, value: p.discount },
            { name: 'Price', type: sql.Float, value: p.price },
            { name: 'TotalPrice', type: sql.Float, value: p.totalPrice },
            { name: 'ManufactID', type: sql.Int, value: p.manufactId },
            { name: 'WorkType', type: sql.Int, value: p.workType },
            { name: 'WearhouseNum', type: sql.Int, value: p.wearhouseNum },
            { name: 'W1ID', type: sql.Int, value: p.w1Id },
            { name: 'W1Des', type: sql.NVarChar(100), value: p.w1Des.slice(0, 100) },
            { name: 'W2ID', type: sql.Int, value: p.w2Id },
            { name: 'W2Des', type: sql.NVarChar(100), value: p.w2Des.slice(0, 100) },
        ]);
        return { success: true as const };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('insertMarketingHand:', msg);
        return { success: false as const, message: msg };
    }
}

import type { LineItem } from './types';

/** ערך טקסט ראשון לא ריק מרשומת SQL */
export function str(row: Record<string, unknown> | null, ...keys: string[]): string {
    if (!row) return '';
    for (const k of keys) {
        const v = row[k];
        if (v != null && String(v).trim() !== '') return String(v);
    }
    return '';
}

export function num(row: Record<string, unknown> | null, key: string, fallback = 0): number {
    if (!row) return fallback;
    const v = row[key];
    const n = typeof v === 'number' ? v : parseFloat(String(v));
    return Number.isFinite(n) ? n : fallback;
}

/** מספר ראשון תקף מרשומת SQL (מחיר חשבונית: PriceInv / priceinv) */
export function numFromRow(
    row: Record<string, unknown> | null,
    fallback = 0,
    ...keys: string[]
): number {
    if (!row) return fallback;
    for (const k of keys) {
        const v = row[k];
        if (v == null) continue;
        const n = typeof v === 'number' ? v : parseFloat(String(v));
        if (Number.isFinite(n)) return n;
    }
    return fallback;
}

export function qml(row: Record<string, unknown> | null): number | null {
    if (!row) return null;
    const keys = ['QuntInML', 'quntinML', 'Quntities', 'Quantity', 'quantity'];
    for (const key of keys) {
        const value = row[key];
        if (value == null) continue;
        const n = typeof value === 'number' ? value : parseFloat(String(value));
        if (Number.isFinite(n)) return n;
    }
    return null;
}

export function newLineItem(): LineItem {
    const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `line-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    return {
        id,
        categoryId: '',
        productId: '',
        productSource: null,
        description: '',
        quantity: 1,
        price: 0,
        discount: 0,
        itemCode: '—',
        barcode: '—',
        stockDisplay: '—',
        tireManufacturer: '',
        tireWide: '',
        tireHatach: '',
        tireHight: '',
    };
}

export function lineTotal(qty: number, price: number, discount: number): number {
    const subtotal = qty * price;
    const discountPercent = Math.min(100, Math.max(0, discount));
    const raw = (subtotal * (100 - discountPercent)) / 100;
    return raw > 0 ? Math.round(raw * 100) / 100 : 0;
}

/** תארי ISO (yyyy-mm-dd) לפורמט dd/mm/yyyy לפרוצדורה */
export function isoDateToDdMmYyyy(iso: string): string {
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    const [y, m, d] = parts;
    return `${d}/${m}/${y}`;
}

/** listIndex = אינדקס שורה ברשימת הפריטים (ערך יציב ל-select). */
export function patchFromInvoiceRow(
    row: Record<string, unknown>,
    groupId: number,
    listIndex: number,
): Partial<LineItem> {
    const sort = Math.floor(num(row, 'SortOrder'));
    const desc = str(row, 'Description');
    const price = numFromRow(row, 0, 'PriceInv', 'priceinv', 'PriceINV', 'Price');
    return {
        productId: `inv-${listIndex}`,
        productSource: 'invoice',
        price,
        discount: 0,
        itemCode: String(sort),
        barcode: '—',
        stockDisplay: '—',
        db: {
            source: 'invoice',
            groupId,
            generlDes: desc,
            desId: sort,
            item: desc,
            itemId: 0,
            basePrice: price,
            manufactId: 0,
            workType: 0,
        },
    };
}

export function patchFromTsmigRow(row: Record<string, unknown>, groupId: number): Partial<LineItem> {
    const lineId = Math.floor(num(row, 'LineID'));
    const price = num(row, 'Price');
    const desc = str(row, 'Description');
    const mid = Math.floor(num(row, 'MenufacturerID'));
    const our = Math.floor(num(row, 'OurID'));
    const q = qml(row);
    const itemCode =
        str(
            row,
            'MenufacturerDegem',
            'MenufacturerDEgem',
            'ManufactureDegem',
            'Degem',
        ) || String(our || lineId);
    return {
        productId: `tsmig-${lineId}`,
        productSource: 'tsmig',
        price,
        discount: 0,
        itemCode,
        barcode: '—',
        stockDisplay: q != null ? String(q) : '—',
        db: {
            source: 'tsmig',
            groupId,
            generlDes: desc,
            desId: lineId,
            item: desc,
            itemId: our,
            basePrice: price,
            manufactId: mid,
            workType: 0,
        },
    };
}

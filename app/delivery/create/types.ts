/** Snapshot fields for InsertMarketingHand line */
export type LineItemDbSnapshot = {
    source: 'invoice' | 'tsmig';
    groupId: number;
    generlDes: string;
    desId: number;
    item: string;
    itemId: number;
    basePrice: number;
    manufactId: number;
    workType: number;
};

export type LineItem = {
    id: string;
    categoryId: string;
    productId: string;
    /** מקור בחירת מוצר — חשבונית עבודה או מלאי צמיגים */
    productSource: 'invoice' | 'tsmig' | null;
    description: string;
    quantity: number;
    price: number;
    discount: number;
    itemCode: string;
    barcode: string;
    stockDisplay: string;
    db?: LineItemDbSnapshot;
    /** חיפוש צמיג (קטגוריות עם ItemBox) */
    tireManufacturer?: string;
    tireWide?: string;
    tireHatach?: string;
    tireHight?: string;
};

export type CategoryOption = {
    id: string;
    label: string;
    itemBox: boolean;
};

export type SelectionMode = 'name' | 'car';

export type CustomerSelectionSource = 'name' | 'car' | null;

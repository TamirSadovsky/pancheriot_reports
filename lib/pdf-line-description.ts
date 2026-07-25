/**
 * תיאור שורת פריט לציור על PDF: שם מוצר + הערות (מופרדים ברווח).
 * אם ההערות ריקות או זהות לשם המוצר — מוצג רק שם המוצר (תאימות לנתונים ישנים).
 */
export const LINE_DESCRIPTION_PDF_MAX = 40;

export function formatLineItemDescription(item: string, notes: string): string {
    const product = item.trim();
    const comment = notes.trim();
    if (product && comment && product !== comment) return `${product} ${comment}`;
    return product || comment;
}

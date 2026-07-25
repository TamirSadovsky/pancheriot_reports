'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
    findCategories,
    findCustFromCar,
    findItemList,
    findManufacturers,
    insertInvoiceMainHand,
    insertInvoiceResiptHand,
    requestAndSaveAllocation,
    saveCreditInvoiceHeader,
    saveCreditInvoiceLine,
} from '../../actions';
import type { CategoryOption, LineItem } from '../types';
import { LINE_NOTES_MAX_LENGTH } from '../constants';
import { lineTotal, newLineItem, num, patchFromInvoiceRow, patchFromTsmigRow, str } from '../utils';

/** שלב צורת תשלום שנפתח לאחר שמירת חשבונית חדשה. */
export type InvoicePaymentStep = {
    invoiceId: number;
    invoiceTotal: number;
    customerName: string;
    /** טלפון מתוך החשבונית עצמה (תומך גם בלקוח מזדמן). */
    phone: string;
    email: string;
    customerId: number;
};

/** שלב שליחת החשבונית (וואטסאפ/מייל) שנפתח לאחר שמירת צורת התשלום. */
export type InvoiceSendStepData = {
    invoiceId: number;
    customerId: number;
    customerName: string;
    phone: string;
    email: string;
};

/** סוג המסמך — חשבונית רגילה או חשבונית מס (נשמרת בטבלאות CreditInvoice*). */
export type InvoiceDocType = 'invoice' | 'taxInvoice';

export type UseInvoiceCreateFormOptions = {
    docType?: InvoiceDocType;
};

export function useInvoiceCreateForm(options?: UseInvoiceCreateFormOptions) {
    const docType: InvoiceDocType = options?.docType ?? 'invoice';
    const isTax = docType === 'taxInvoice';
    const LOGIN_NEXT = isTax ? '/tax-invoice/create' : '/invoice/create';
    const router = useRouter();
    const defaultDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

    const [clientId, setClientId] = useState<number | null>(null);
    const [categoryOptions, setCategoryOptions] = useState<CategoryOption[]>([]);
    const [manufacturers, setManufacturers] = useState<Record<string, unknown>[]>([]);
    const [itemsByGroup, setItemsByGroup] = useState<Record<string, Record<string, unknown>[]>>({});
    const [tsmigByLine, setTsmigByLine] = useState<Record<string, Record<string, unknown>[]>>({});
    const [loadingGroupId, setLoadingGroupId] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [inventoryModal, setInventoryModal] = useState<{ lineId: string; groupId: number } | null>(
        null,
    );

    const [customerName, setCustomerName] = useState('');
    const [companyId, setCompanyId] = useState('');
    const [invoiceCarNumber, setInvoiceCarNumber] = useState('');
    const [resolvedCustomerId, setResolvedCustomerId] = useState(0);
    const [resolvedEmail, setResolvedEmail] = useState('');
    const [carLookupLoading, setCarLookupLoading] = useState(false);
    const [carLookupError, setCarLookupError] = useState<string | null>(null);
    const [carLookupCandidates, setCarLookupCandidates] = useState<Record<string, unknown>[]>([]);
    const carSearchRequestRef = useRef(0);

    const [date, setDate] = useState(defaultDate);
    const [vehicleNumber, setVehicleNumber] = useState('');
    const [vehicleType, setVehicleType] = useState('');
    const [mileage, setMileage] = useState('');
    const [driver, setDriver] = useState('');
    const [orderNumber, setOrderNumber] = useState('');
    const [phone, setPhone] = useState('');
    const [comments, setComments] = useState('');

    const [paymentStep, setPaymentStep] = useState<InvoicePaymentStep | null>(null);
    const [sendStep, setSendStep] = useState<InvoiceSendStepData | null>(null);

    const [lineItems, setLineItems] = useState<LineItem[]>(() => [newLineItem()]);

    useEffect(() => {
        const raw = typeof window !== 'undefined' ? localStorage.getItem('clientId') : null;
        const id = raw ? Number(raw) : NaN;
        if (!raw || Number.isNaN(id)) {
            router.replace(`/login?next=${encodeURIComponent(LOGIN_NEXT)}`);
            return;
        }
        setClientId(id);
    }, [router, LOGIN_NEXT]);

    useEffect(() => {
        if (clientId == null) return;
        void (async () => {
            const catRes = await findCategories(clientId);
            if (catRes.success) {
                const cats = catRes.rows
                        .map((row) => ({
                            id: String(row.GroupId ?? ''),
                            label: String(row.Description ?? row.GroupId ?? ''),
                            itemBox: Boolean(row.ItemBox),
                        }))
                        .filter((c) => c.id !== '');
                setCategoryOptions(cats);
            }
            const mfr = await findManufacturers(clientId);
            if (mfr.success) {
                setManufacturers(mfr.rows);
            }
        })();
    }, [clientId]);

    /** מספר רכב אחד — עדכון בלוק לקוח ובפרטי משלוח יחד */
    const syncCarNumber = useCallback((v: string) => {
        setInvoiceCarNumber(v);
        setVehicleNumber(v);
    }, []);

    const safeCarNum = useCallback((row: Record<string, unknown>) => {
        return str(row, 'CarNum', 'carNum', 'CarNumber').trim();
    }, []);

    const applyCarLookupRow = useCallback(
        (row: Record<string, unknown>) => {
            const car = safeCarNum(row);
            const name = str(row, 'CustomerName', 'Name', 'CostomerName');
            const type = str(row, 'TypeOfCar');
            const custId = num(row, 'CustomerID');
            const mail = str(row, 'e-mail', 'Email', 'email', 'eMail');
            const tel = str(row, 'CellPhone', 'Phone1', 'Phone', 'PhoneN');
            const comp = str(row, 'CompID', 'compID', 'CompanyID').replace(/\D/g, '').slice(0, 9);
            if (car) syncCarNumber(car);
            if (name) setCustomerName(name);
            if (type) setVehicleType(type);
            if (tel) setPhone((p) => (p.trim() ? p : tel));
            if (comp) setCompanyId(comp);
            setResolvedEmail(mail);
            setResolvedCustomerId(custId);
            setCarLookupCandidates([]);
            setCarLookupError(null);
        },
        [safeCarNum, syncCarNumber],
    );

    const pickCarLookupCandidate = useCallback(
        (row: Record<string, unknown>) => {
            applyCarLookupRow(row);
        },
        [applyCarLookupRow],
    );

    useEffect(() => {
        if (clientId == null) return;
        const trimmed = invoiceCarNumber.trim();
        if (!trimmed) {
            setCarLookupLoading(false);
            setCarLookupError(null);
            setCarLookupCandidates([]);
            setResolvedCustomerId(0);
            return;
        }
        if (trimmed.length < 4) return;

        const requestId = ++carSearchRequestRef.current;
        const timer = setTimeout(() => {
            void (async () => {
                setCarLookupLoading(true);
                setCarLookupError(null);
                try {
                    const res = await findCustFromCar(clientId, trimmed);
                    if (requestId !== carSearchRequestRef.current) return;
                    if (!res.success) {
                        setCarLookupError('message' in res ? res.message : 'שגיאת חיפוש');
                        setCarLookupCandidates([]);
                        return;
                    }
                    if (res.rows.length === 0) {
                        setCarLookupError('לא נמצא רכב עם מספר זה');
                        setCarLookupCandidates([]);
                        setResolvedCustomerId(0);
                    } else if (res.rows.length === 1) {
                        applyCarLookupRow(res.rows[0]);
                    } else {
                        setCarLookupCandidates(res.rows);
                        setCarLookupError('נמצאו מספר רשומות — בחר מהרשימה');
                    }
                } finally {
                    if (requestId === carSearchRequestRef.current) setCarLookupLoading(false);
                }
            })();
        }, 450);

        return () => clearTimeout(timer);
    }, [clientId, invoiceCarNumber, applyCarLookupRow]);

    const updateLineItem = useCallback((lineId: string, patch: Partial<LineItem>) => {
        setLineItems((items) => items.map((it) => (it.id === lineId ? { ...it, ...patch } : it)));
    }, []);

    const onCategoryChange = useCallback(
        async (lineId: string, categoryId: string) => {
            setLineItems((prev) =>
                prev.map((it) =>
                    it.id === lineId ? { ...newLineItem(), id: lineId, categoryId } : it,
                ),
            );
            setTsmigByLine((prev) => {
                const next = { ...prev };
                delete next[lineId];
                return next;
            });

            if (!clientId || !categoryId) return;

            const meta = categoryOptions.find((c) => c.id === categoryId);
            if (meta?.itemBox) return;

            setLoadingGroupId(categoryId);
            try {
                const res = await findItemList(clientId, Number(categoryId));
                if (!res.success) return;
                setItemsByGroup((prev) => ({ ...prev, [categoryId]: res.rows }));
                const first = res.rows[0] ?? null;
                if (first) {
                    const patch = patchFromInvoiceRow(first, Number(categoryId), 0);
                    setLineItems((prev) =>
                        prev.map((it) => (it.id === lineId ? { ...it, ...patch } : it)),
                    );
                }
            } finally {
                setLoadingGroupId(null);
            }
        },
        [clientId, categoryOptions],
    );

    const onProductChange = useCallback(
        (lineId: string, productId: string, categoryId: string) => {
            if (!productId || !categoryId) return;
            const gid = Number(categoryId);
            if (productId.startsWith('tsmig-')) {
                const lid = Number(productId.replace('tsmig-', ''));
                const rows = tsmigByLine[lineId] ?? [];
                const row = rows.find((r) => Math.floor(num(r, 'LineID')) === lid);
                if (row) {
                    const patch = patchFromTsmigRow(row, gid);
                    setLineItems((prev) =>
                        prev.map((it) => (it.id === lineId ? { ...it, ...patch } : it)),
                    );
                }
                return;
            }
            if (productId.startsWith('inv-')) {
                const listIndex = Number(productId.replace('inv-', ''));
                const rows = itemsByGroup[categoryId] ?? [];
                const row =
                    Number.isInteger(listIndex) && listIndex >= 0 && listIndex < rows.length
                        ? rows[listIndex]
                        : undefined;
                if (row) {
                    const patch = patchFromInvoiceRow(row, gid, listIndex);
                    setLineItems((prev) =>
                        prev.map((it) => (it.id === lineId ? { ...it, ...patch } : it)),
                    );
                }
            }
        },
        [itemsByGroup, tsmigByLine],
    );

    const addLineItem = useCallback(() => {
        setLineItems((items) => [...items, newLineItem()]);
    }, []);

    const removeLineItem = useCallback((lineId: string) => {
        setLineItems((items) => (items.length <= 1 ? items : items.filter((x) => x.id !== lineId)));
        setTsmigByLine((prev) => {
            const n = { ...prev };
            delete n[lineId];
            return n;
        });
        setInventoryModal((m) => (m?.lineId === lineId ? null : m));
    }, []);

    const openInventoryModal = useCallback(
        (lineId: string) => {
            const line = lineItems.find((l) => l.id === lineId);
            const gid = Number(line?.categoryId);
            if (!line?.categoryId || !Number.isFinite(gid)) return;
            setInventoryModal({ lineId, groupId: gid });
        },
        [lineItems],
    );

    const closeInventoryModal = useCallback(() => setInventoryModal(null), []);

    const applyInventoryRowFromModal = useCallback((row: Record<string, unknown>) => {
        setInventoryModal((m) => {
            if (!m) return null;
            const { lineId, groupId } = m;
            const patch = patchFromTsmigRow(row, groupId);
            setLineItems((prev) =>
                prev.map((it) => (it.id === lineId ? { ...it, ...patch } : it)),
            );
            setTsmigByLine((prev) => ({ ...prev, [lineId]: [row] }));
            return null;
        });
    }, []);

    const bumpQuantity = useCallback((lineId: string, delta: number) => {
        setLineItems((items) =>
            items.map((it) => {
                if (it.id !== lineId) return it;
                const next = Math.max(1, Math.min(9999, it.quantity + delta));
                return { ...it, quantity: next };
            }),
        );
    }, []);

    const fillQuantityFromStock = useCallback((lineId: string) => {
        setLineItems((items) =>
            items.map((it) => {
                if (it.id !== lineId) return it;
                const n = parseInt(String(it.stockDisplay).replace(/\D/g, ''), 10);
                if (!Number.isFinite(n) || n < 1) return it;
                return { ...it, quantity: Math.min(n, 9999) };
            }),
        );
    }, []);

    const clearCustomer = useCallback(() => {
        carSearchRequestRef.current += 1;
        setCustomerName('');
        setCompanyId('');
        setInvoiceCarNumber('');
        setVehicleNumber('');
        setVehicleType('');
        setPhone('');
        setResolvedCustomerId(0);
        setResolvedEmail('');
        setCarLookupError(null);
        setCarLookupCandidates([]);
        setCarLookupLoading(false);
    }, []);

    const handleSubmit = useCallback(
        async (e: FormEvent) => {
            e.preventDefault();
            const nameTrim = customerName.trim();
            const carTrim = invoiceCarNumber.trim();
            if (!nameTrim && !carTrim) {
                alert('נא להזין שם לקוח או מספר רכב (לפחות אחד מהם)');
                return;
            }
            const validLines = lineItems.filter(
                (li) => li.categoryId && li.productId && li.db && li.quantity >= 1,
            );
            if (validLines.length === 0) {
                alert('נא למלא לפחות פריט אחד (קטגוריה, מוצר וכמות).');
                return;
            }
            if (clientId == null) return;

            const draftTotal = validLines.reduce(
                (sum, li) => sum + lineTotal(li.quantity, li.price, li.discount),
                0,
            );
            const companyIdDigits = companyId.replace(/\D/g, '').slice(0, 9);
            if (draftTotal > 5000 && !companyIdDigits) {
                alert('בחשבונית מעל 5,000 ₪ חובה למלא ח.פ / ע.מ');
                return;
            }
            const depIdForDb = companyIdDigits ? Number(companyIdDigits) : 0;
            if (companyIdDigits && (!Number.isFinite(depIdForDb) || depIdForDb <= 0)) {
                alert('ח.פ / ע.מ לא תקין');
                return;
            }

            const customerNameForDb = nameTrim.slice(0, 50);
            const carNumForDb = carTrim.slice(0, 50);

            setSaving(true);
            try {
                const now = new Date();
                const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

                // הפרוצדורה מקצה את מספר החשבונית ומחזירה אותו — משתמשים בו לשורות ולתשלומים.
                // חשבונית מס נשמרת בטבלאות CreditInvoice* (Hand + Main); חשבונית רגילה ב-InvoiceMainHand.
                const mainRes = isTax
                    ? await saveCreditInvoiceHeader({
                          clientId,
                          date,
                          time: timeStr,
                          customerId: resolvedCustomerId,
                          customerName: customerNameForDb,
                          carNum: carNumForDb,
                          kil: mileage.slice(0, 20),
                          typeOfCar: vehicleType.slice(0, 40),
                          comments: comments.slice(0, 255),
                          workerId: 0,
                          workerName: '',
                          driverName: driver.slice(0, 40),
                          phoneN: phone.slice(0, 50),
                          confirmationNumber: '',
                          confirmationNumber9: '',
                          depId: depIdForDb,
                      })
                    : await insertInvoiceMainHand({
                          clientId,
                          date,
                          time: timeStr,
                          customerId: resolvedCustomerId,
                          customerName: customerNameForDb,
                          carNum: carNumForDb,
                          kil: mileage.slice(0, 20),
                          typeOfCar: vehicleType.slice(0, 40),
                          comments: comments.slice(0, 255),
                          workerId: 0,
                          workerName: driver.slice(0, 25),
                          numPayCredit: orderNumber.slice(0, 50),
                          phoneN: phone.slice(0, 50),
                          confirmationNumber: '',
                          confirmationNumber9: '',
                          depId: depIdForDb,
                      });

                if (!mainRes.success) {
                    alert(mainRes.message ?? 'שגיאה בשמירת כותרת חשבונית');
                    return;
                }

                const invoiceId = mainRes.invoiceId;

                let invoiceTotal = 0;
                for (const [lineIndex, line] of validLines.entries()) {
                    const db = line.db!;
                    const qty = line.quantity;
                    const unit = line.price;
                    const disc = line.discount;
                    const total = lineTotal(qty, unit, disc);
                    invoiceTotal += total;
                    const vatRate = 18;
                    const vat = Math.round(total * (vatRate / 100) * 100) / 100;
                    const lineParams = {
                        clientId,
                        invoiceId,
                        workTypeId: lineIndex + 1,
                        generlDes: line.description.trim().slice(0, LINE_NOTES_MAX_LENGTH),
                        desId: db.desId,
                        barCode: line.barcode === '—' ? '' : line.barcode.slice(0, 20),
                        item: db.item.slice(0, 100),
                        itemId: db.itemId,
                        quantities: qty,
                        basePrice: unit,
                        discount: disc,
                        price: unit,
                        totalPrice: total,
                        vat,
                        vatRate,
                        manufactId: db.manufactId,
                        wearhouseNum: 0,
                        w1Id: 0,
                        w1Des: '',
                        w2Id: 0,
                        w2Des: '',
                    };
                    const lineRes = isTax
                        ? await saveCreditInvoiceLine(lineParams)
                        : await insertInvoiceResiptHand(lineParams);
                    if (!lineRes.success) {
                        alert(lineRes.message ?? 'שגיאה בשמירת שורת פריט');
                        return;
                    }
                }

                const roundedTotal = Math.round(invoiceTotal * 100) / 100;

                // מספר הקצאה נדרש רק בחשבונית מעל 5,000 ₪ (גם רגילה וגם מס).
                if (roundedTotal > 5000) {
                    const allocationRes = await requestAndSaveAllocation({
                        clientId,
                        invoiceId,
                        docType: isTax ? 'taxInvoice' : 'invoice',
                        customerVatNumber: depIdForDb,
                        customerName: customerNameForDb,
                        invoiceDate: date,
                        linesNetTotal: roundedTotal,
                    });
                    if (!allocationRes.success) {
                        alert(allocationRes.message ?? 'שגיאה בקבלת מספר הקצאה');
                        return;
                    }
                }

                if (isTax) {
                    // חשבונית מס — מדלגים על צורת תשלום ועוברים ישר לשלב השליחה.
                    setSendStep({
                        invoiceId,
                        customerId: resolvedCustomerId,
                        customerName: customerNameForDb,
                        phone: phone.trim(),
                        email: resolvedEmail.trim(),
                    });
                } else {
                    // החשבונית והשורות נשמרו — פותחים את שלב צורת התשלום.
                    setPaymentStep({
                        invoiceId,
                        invoiceTotal: roundedTotal,
                        customerName: customerNameForDb,
                        phone: phone.trim(),
                        email: resolvedEmail.trim(),
                        customerId: resolvedCustomerId,
                    });
                }
            } finally {
                setSaving(false);
            }
        },
        [
            customerName,
            companyId,
            invoiceCarNumber,
            vehicleNumber,
            lineItems,
            clientId,
            date,
            orderNumber,
            mileage,
            vehicleType,
            driver,
            comments,
            phone,
            resolvedCustomerId,
            resolvedEmail,
            isTax,
        ],
    );

    /** דילוג/יציאה משלב התשלום — חזרה למסך הפתיחה. */
    const completePaymentFlow = useCallback(() => {
        setPaymentStep(null);
        router.push('/dashboard');
    }, [router]);

    /** התשלומים נשמרו — מעבר לשלב שליחת החשבונית (וואטסאפ/מייל). */
    const openInvoiceSendStep = useCallback(() => {
        setPaymentStep((ps) => {
            if (ps) {
                setSendStep({
                    invoiceId: ps.invoiceId,
                    customerId: ps.customerId,
                    customerName: ps.customerName,
                    phone: ps.phone,
                    email: ps.email,
                });
            }
            return null;
        });
    }, []);

    /** סיום שלב השליחה — חזרה למסך הפתיחה. */
    const completeSendFlow = useCallback(() => {
        setSendStep(null);
        router.push('/dashboard');
    }, [router]);

    return {
        router,
        clientId,
        catalog: {
            clientId,
            categoryOptions,
            manufacturers,
            itemsByGroup,
            tsmigByLine,
            loadingGroupId,
            inventoryModal,
            openInventoryModal,
            closeInventoryModal,
            applyInventoryRowFromModal,
        },
        customer: {
            customerName,
            setCustomerName,
            companyId,
            setCompanyId,
            carNumber: invoiceCarNumber,
            setCarNumber: syncCarNumber,
            clearCustomer,
            carLookupLoading,
            carLookupError,
            carLookupCandidates,
            pickCarLookupCandidate,
        },
        shipment: {
            date,
            setDate,
            vehicleNumber,
            setVehicleNumber: syncCarNumber,
            vehicleType,
            setVehicleType,
            mileage,
            setMileage,
            driver,
            setDriver,
            orderNumber,
            setOrderNumber,
            phone,
            setPhone,
            comments,
            setComments,
        },
        paymentStep,
        completePaymentFlow,
        openInvoiceSendStep,
        sendStep,
        completeSendFlow,
        lineItems: {
            lineItems,
            updateLineItem,
            onCategoryChange,
            onProductChange,
            addLineItem,
            removeLineItem,
            bumpQuantity,
            fillQuantityFromStock,
            lineTotal,
        },
        handleSubmit,
        saving,
    };
}

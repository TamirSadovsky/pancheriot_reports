'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
    findCustList,
    findCustFromCar,
    findCategories,
    findItemList,
    findManufacturers,
    insertMarketingHand,
    insertMarketingMainHand,
} from '../../actions';
import type { CategoryOption, CustomerSelectionSource, LineItem, SelectionMode } from '../types';
import {
    lineTotal,
    newLineItem,
    num,
    patchFromInvoiceRow,
    patchFromTsmigRow,
    str,
} from '../utils';
import {
    customerEmailFromRow,
    customerPhoneFromRow,
} from '@/lib/delivery-contact';
import type { DeliverySendStep } from '../components/DeliverySendModal';

const LOGIN_NEXT = '/delivery/create';

export function useDeliveryCreateForm() {
    const router = useRouter();
    const defaultDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

    const [clientId, setClientId] = useState<number | null>(null);
    const [categoryOptions, setCategoryOptions] = useState<CategoryOption[]>([]);
    const [manufacturers, setManufacturers] = useState<Record<string, unknown>[]>([]);
    const [itemsByGroup, setItemsByGroup] = useState<Record<string, Record<string, unknown>[]>>({});
    const [tsmigByLine, setTsmigByLine] = useState<Record<string, Record<string, unknown>[]>>({});
    const [loadingGroupId, setLoadingGroupId] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    /** מודאל חיפוש מלאי (רק קטגוריות ItemBox) */
    const [inventoryModal, setInventoryModal] = useState<{ lineId: string; groupId: number } | null>(
        null,
    );

    const [mode, setMode] = useState<SelectionMode>('name');
    const [nameQuery, setNameQuery] = useState('');
    const [carQuery, setCarQuery] = useState('');
    const [listResults, setListResults] = useState<Record<string, unknown>[]>([]);
    const [loadingSearch, setLoadingSearch] = useState(false);
    const [searchError, setSearchError] = useState<string | null>(null);
    const [selectedRow, setSelectedRow] = useState<Record<string, unknown> | null>(null);
    const [selectionSource, setSelectionSource] = useState<CustomerSelectionSource>(null);
    const nameSearchRequestRef = useRef(0);

    const [date, setDate] = useState(defaultDate);
    const [vehicleNumber, setVehicleNumber] = useState('');
    const [vehicleType, setVehicleType] = useState('');
    const [mileage, setMileage] = useState('');
    const [driver, setDriver] = useState('');
    const [orderNumber, setOrderNumber] = useState('');
    const [phone, setPhone] = useState('');
    const [comments, setComments] = useState('');

    const [lineItems, setLineItems] = useState<LineItem[]>(() => [newLineItem()]);
    const [sendStep, setSendStep] = useState<DeliverySendStep | null>(null);

    const safeCarNum = useCallback((row: Record<string, unknown> | null) => {
        const raw = row?.CarNum;
        if (raw == null || raw === false) return '';
        const txt = String(raw).trim();
        return txt.toLowerCase() === 'false' ? '' : txt;
    }, []);

    useEffect(() => {
        const raw = typeof window !== 'undefined' ? localStorage.getItem('clientId') : null;
        const id = raw ? Number(raw) : NaN;
        if (!raw || Number.isNaN(id)) {
            router.replace(`/login?next=${encodeURIComponent(LOGIN_NEXT)}`);
            return;
        }
        setClientId(id);
    }, [router]);

    useEffect(() => {
        if (clientId == null) return;
        void (async () => {
            const catRes = await findCategories(clientId);
            if (catRes.success) {
                setCategoryOptions(
                    catRes.rows
                        .map((row) => ({
                            id: String(row.GroupId ?? ''),
                            label: String(row.Description ?? row.GroupId ?? ''),
                            itemBox: Boolean(row.ItemBox),
                        }))
                        .filter((c) => c.id !== ''),
                );
            }
            const mfr = await findManufacturers(clientId);
            if (mfr.success) setManufacturers(mfr.rows);
        })();
    }, [clientId]);

    const updateLineItem = useCallback((lineId: string, patch: Partial<LineItem>) => {
        setLineItems((items) => items.map((it) => (it.id === lineId ? { ...it, ...patch } : it)));
    }, []);

    const onCategoryChange = useCallback(
        async (lineId: string, categoryId: string) => {
            setLineItems((prev) =>
                prev.map((it) =>
                    it.id === lineId
                        ? { ...newLineItem(), id: lineId, categoryId }
                        : it,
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
                /* פריט ראשון לפי סדר הרשימה מהשרת */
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

    const clearSelection = useCallback(() => {
        setSelectedRow(null);
        setSelectionSource(null);
        setListResults([]);
        setSearchError(null);
        setVehicleNumber('');
        setVehicleType('');
        setPhone('');
    }, []);

    const applyCustomerFromListRow = useCallback((row: Record<string, unknown>) => {
        setSelectedRow(row);
        setSelectionSource('name');
        setVehicleNumber(safeCarNum(row));
        setVehicleType(str(row, 'TypeOfCar'));
        setPhone(str(row, 'Phone1', 'CellPhone', 'Phone2'));
        setDriver(str(row, 'ContactPerson'));
        setComments((c) => c || str(row, 'Comments'));
    }, [safeCarNum]);

    const applyCustomerFromCarRow = useCallback((row: Record<string, unknown>) => {
        setSelectedRow(row);
        setSelectionSource('car');
        setVehicleNumber(safeCarNum(row));
        setVehicleType(str(row, 'TypeOfCar'));
        setPhone('');
    }, [safeCarNum]);

    const executeNameSearch = useCallback(
        async (query: string, clearBefore: boolean) => {
            if (clientId == null) return;
            const q = query.trim();
            const requestId = ++nameSearchRequestRef.current;
            if (!q) {
                setListResults([]);
                setSearchError(null);
                setSelectedRow(null);
                setSelectionSource(null);
                setLoadingSearch(false);
                return;
            }
            setLoadingSearch(true);
            setSearchError(null);
            if (clearBefore) setListResults([]);
            setSelectedRow(null);
            setSelectionSource(null);
            try {
                const res = await findCustList(clientId, q);
                if (requestId !== nameSearchRequestRef.current) return;
                if (!res.success) {
                    setListResults([]);
                    setSearchError('message' in res ? res.message : 'שגיאת חיפוש');
                    return;
                }
                setListResults(res.rows);
                if (res.rows.length === 0) setSearchError('לא נמצאו תוצאות');
            } finally {
                if (requestId === nameSearchRequestRef.current) setLoadingSearch(false);
            }
        },
        [clientId],
    );

    const runNameSearch = useCallback(async () => {
        await executeNameSearch(nameQuery, true);
    }, [executeNameSearch, nameQuery]);

    const runCarSearch = useCallback(async () => {
        if (clientId == null) return;
        setLoadingSearch(true);
        setSearchError(null);
        setListResults([]);
        setSelectedRow(null);
        setSelectionSource(null);
        try {
            const res = await findCustFromCar(clientId, carQuery);
            if (!res.success) {
                setSearchError('message' in res ? res.message : 'שגיאת חיפוש');
                return;
            }
            setListResults(res.rows);
            if (res.rows.length === 0) setSearchError('לא נמצא רכב עם מספר זה');
            else if (res.rows.length === 1) applyCustomerFromCarRow(res.rows[0]);
        } finally {
            setLoadingSearch(false);
        }
    }, [clientId, carQuery, applyCustomerFromCarRow]);

    useEffect(() => {
        if (mode !== 'name' || clientId == null) return;
        const q = nameQuery.trim();
        if (!q) {
            setListResults([]);
            setSearchError(null);
            setSelectedRow(null);
            setSelectionSource(null);
            setLoadingSearch(false);
            return;
        }

        let active = true;
        const timer = setTimeout(() => {
            void executeNameSearch(q, false);
        }, 300);

        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [mode, clientId, nameQuery, executeNameSearch]);

    const resetModeAndQueries = useCallback(() => {
        clearSelection();
        setNameQuery('');
        setCarQuery('');
    }, [clearSelection]);

    const displayCustomerName = selectedRow ? str(selectedRow, 'Name', 'CustomerName') : '';

    const handleSubmit = useCallback(
        async (e: FormEvent) => {
            e.preventDefault();
            if (!selectedRow || !str(selectedRow, 'CustomerID')) {
                alert('נא לבחור לקוח מהרשימה או לפי מספר רכב');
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

            setSaving(true);
            try {
                const now = new Date();
                const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

                /* כותרת התעודה (MarketingMainHand). InternalID: מטבלת לקוח/רכב; אם חסר — ברירת מחדל 1000 */
                const parsedInternal = parseInt(str(selectedRow, 'InternalID'), 10);
                const internalId =
                    Number.isFinite(parsedInternal) && parsedInternal > 0 ? parsedInternal : 1000;
                const internalNumStr = str(selectedRow, 'InternalID').trim() || String(internalId);

                // הפרוצדורה מקצה את מספר התעודה ומחזירה אותו — משתמשים בו לשמירת השורות והשליחה.
                const mainRes = await insertMarketingMainHand({
                    clientId,
                    typeId: 0,
                    date,
                    time: timeStr,
                    customerId: parseInt(str(selectedRow, 'CustomerID'), 10) || 0,
                    internalId,
                    customerName: displayCustomerName.slice(0, 50),
                    internalNum: internalNumStr.slice(0, 50),
                    carNum: vehicleNumber.slice(0, 50),
                    orderNum: orderNumber.slice(0, 50),
                    kil: mileage.slice(0, 20),
                    typeOfCar: vehicleType.slice(0, 40),
                    driverName: driver.slice(0, 40),
                    comments: comments.slice(0, 255),
                    signature: '',
                    workerId: 0,
                    workerName: '',
                    closeItem: 0,
                    invoiced: 0,
                    invoicedDate: '',
                    bodyNum: str(selectedRow, 'BodyNum').slice(0, 25),
                    phoneN: phone.slice(0, 50),
                    scanLink: '',
                });

                if (!mainRes.success) {
                    alert(mainRes.message ?? 'שגיאה בשמירת כותרת');
                    return;
                }

                const shipmentId = mainRes.shipmentId;

                for (const [lineIndex, line] of validLines.entries()) {
                    const db = line.db!;
                    const qty = line.quantity;
                    const unit = line.price;
                    const disc = line.discount;
                    const total = lineTotal(qty, unit, disc);
                    const lineRes = await insertMarketingHand({
                        clientId,
                        shipmentId,
                        /* PK ב-MarketingHand כולל WorkTypeID — חייב להיות ייחודי בתוך Shipment */
                        workTypeId: lineIndex + 1,
                        generlDes: (line.description || db.generlDes).slice(0, 100),
                        desId: db.desId,
                        barCode: line.barcode === '—' ? '' : line.barcode.slice(0, 20),
                        item: db.item.slice(0, 100),
                        itemId: db.itemId,
                        quantities: qty,
                        basePrice: unit,
                        discount: disc,
                        price: unit,
                        totalPrice: total,
                        manufactId: db.manufactId,
                        workType: db.workType,
                        wearhouseNum: 0,
                        w1Id: 0,
                        w1Des: '',
                        w2Id: 0,
                        w2Des: '',
                    });
                    if (!lineRes.success) {
                        alert(lineRes.message ?? 'שגיאה בשמירת שורת פריט');
                        return;
                    }
                }

                alert('התעודה נשמרה בהצלחה');
                const custId = parseInt(str(selectedRow, 'CustomerID'), 10) || 0;
                const dbPhone = customerPhoneFromRow(selectedRow);
                const dbEmail = customerEmailFromRow(selectedRow);
                setSendStep({
                    shipmentId,
                    customerId: custId,
                    customerName: displayCustomerName,
                    originalPhone: dbPhone,
                    originalEmail: dbEmail,
                    phone: phone.trim() || dbPhone,
                    email: dbEmail,
                });
            } finally {
                setSaving(false);
            }
        },
        [
            selectedRow,
            lineItems,
            clientId,
            date,
            displayCustomerName,
            vehicleNumber,
            orderNumber,
            mileage,
            vehicleType,
            driver,
            comments,
            phone,
        ],
    );

    const completeSendFlow = useCallback(() => {
        setSendStep(null);
        router.push('/dashboard');
    }, [router]);

    const skipSendFlow = useCallback(() => {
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
            mode,
            setMode,
            nameQuery,
            setNameQuery,
            carQuery,
            setCarQuery,
            listResults,
            loadingSearch,
            searchError,
            selectedRow,
            selectionSource,
            displayCustomerName,
            clearSelection,
            applyCustomerFromListRow,
            applyCustomerFromCarRow,
            runNameSearch,
            runCarSearch,
            resetModeAndQueries,
        },
        shipment: {
            date,
            setDate,
            vehicleNumber,
            setVehicleNumber,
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
        sendStep,
        completeSendFlow,
        skipSendFlow,
    };
}

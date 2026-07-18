'use client';

import { Calendar } from 'lucide-react';
import { FIELD_INPUT_CLASS } from '../constants';

const LABEL_DATE = '\u05EA\u05D0\u05E8\u05D9\u05DA';

export type ShipmentDetailFieldsProps = {
    date: string;
    setDate: (v: string) => void;
    vehicleNumber: string;
    setVehicleNumber: (v: string) => void;
    vehicleType: string;
    setVehicleType: (v: string) => void;
    mileage: string;
    setMileage: (v: string) => void;
    driver: string;
    setDriver: (v: string) => void;
    orderNumber: string;
    setOrderNumber: (v: string) => void;
    phone: string;
    setPhone: (v: string) => void;
    comments: string;
    setComments: (v: string) => void;
};

export function ShipmentDetailFields({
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
}: ShipmentDetailFieldsProps) {
    return (
        <>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <label className="text-xl font-bold text-black min-w-[120px] shrink-0 sm:text-right">{LABEL_DATE}</label>
                <div className="relative w-full min-w-0">
                    <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className={`${FIELD_INPUT_CLASS} pl-10 [color-scheme:light]`}
                    />
                    <Calendar
                        className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500"
                        aria-hidden
                    />
                </div>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <label className="text-xl font-bold text-black min-w-[120px] shrink-0 sm:text-right">
                    מספר רכב
                </label>
                <input
                    type="text"
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value)}
                    className={FIELD_INPUT_CLASS}
                    dir="ltr"
                    autoComplete="off"
                />
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <label className="text-xl font-bold text-black min-w-[120px] shrink-0 sm:text-right">סוג רכב</label>
                <input
                    type="text"
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    className={FIELD_INPUT_CLASS}
                    autoComplete="off"
                />
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <label className="text-xl font-bold text-black min-w-[120px] shrink-0 sm:text-right">קילומטרז&apos;</label>
                <input
                    type="text"
                    inputMode="numeric"
                    value={mileage}
                    onChange={(e) => setMileage(e.target.value)}
                    className={FIELD_INPUT_CLASS}
                    autoComplete="off"
                />
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <label className="text-xl font-bold text-black min-w-[120px] shrink-0 sm:text-right">נהג</label>
                <input
                    type="text"
                    value={driver}
                    onChange={(e) => setDriver(e.target.value)}
                    className={FIELD_INPUT_CLASS}
                    autoComplete="name"
                />
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <label className="text-xl font-bold text-black min-w-[120px] shrink-0 sm:text-right">מספר הזמנה</label>
                <input
                    type="text"
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    className={FIELD_INPUT_CLASS}
                    autoComplete="off"
                />
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                <label className="text-xl font-bold text-black min-w-[120px] shrink-0 pt-3 sm:text-right">טלפון</label>
                <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={FIELD_INPUT_CLASS}
                    dir="ltr"
                    autoComplete="tel"
                />
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                <label className="text-xl font-bold text-black min-w-[120px] shrink-0 pt-3 sm:text-right">הערות</label>
                <textarea
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    rows={5}
                    className={`${FIELD_INPUT_CLASS} min-h-[140px] resize-y`}
                />
            </div>
        </>
    );
}

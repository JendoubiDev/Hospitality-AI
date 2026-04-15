"use client";

import { createContext, useContext, useState, useEffect, type ReactNode } from "react";

export interface WidgetRoom {
  id: string;
  name: string;
  emoji: string | null;
  type: string;
  price: number;
  max_guests: number;
  size_sqm: number | null;
  amenities: string[];
  photos: string[];
  description: string | null;
  pricePerNight: number;
}

export interface WidgetExtra {
  id: string;
  name: string;
  icon: string | null;
  price: number;
  unit: "person/night" | "night" | "one-way" | "flat";
}

interface WidgetDataContextType {
  extras: WidgetExtra[];
  lowestPrice: number;
  loading: boolean;
  propertyId: string | undefined;
  propertyName: string;
  demoMode: boolean;
}

const WidgetDataContext = createContext<WidgetDataContextType>({
  extras: [],
  lowestPrice: 0,
  loading: true,
  propertyId: undefined,
  propertyName: "",
  demoMode: false,
});

export function WidgetDataProvider({ children, propertyId, demoMode = false }: { children: ReactNode; propertyId?: string; demoMode?: boolean }) {
  const [extras, setExtras] = useState<WidgetExtra[]>([]);
  const [lowestPrice, setLowestPrice] = useState(0);
  const [propertyName, setPropertyName] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const pid = propertyId ? `?propertyId=${propertyId}` : "";
    Promise.all([
      fetch(`/api/extras${pid}`).then((r) => { if (!r.ok) throw new Error(`extras: ${r.status}`); return r.json(); }),
      fetch(`/api/rooms${pid}`).then((r) => { if (!r.ok) throw new Error(`rooms: ${r.status}`); return r.json(); }),
      fetch(`/api/property/public${pid}`).then((r) => r.ok ? r.json() : {}).catch(() => ({})),
    ]).then(([extrasData, roomsData, propData]) => {
      if (Array.isArray(extrasData)) {
        setExtras(extrasData.filter((e: WidgetExtra) => e.price > 0));
      }
      if (Array.isArray(roomsData) && roomsData.length > 0) {
        setLowestPrice(Math.min(...roomsData.map((r: { price: number }) => r.price)));
      }
      if (propData?.name) setPropertyName(propData.name);
    }).catch((err) => {
      console.error("[WidgetDataProvider] Failed to load widget data:", err);
    }).finally(() => setLoading(false));
  }, [propertyId]);

  return (
    <WidgetDataContext.Provider value={{ extras, lowestPrice, loading, propertyId, propertyName, demoMode }}>
      {children}
    </WidgetDataContext.Provider>
  );
}

export function useWidgetData() {
  return useContext(WidgetDataContext);
}

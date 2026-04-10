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
}

const WidgetDataContext = createContext<WidgetDataContextType>({
  extras: [],
  lowestPrice: 0,
  loading: true,
});

export function WidgetDataProvider({ children }: { children: ReactNode }) {
  const [extras, setExtras] = useState<WidgetExtra[]>([]);
  const [lowestPrice, setLowestPrice] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/extras").then((r) => r.json()),
      fetch("/api/rooms").then((r) => r.json()),
    ]).then(([extrasData, roomsData]) => {
      if (Array.isArray(extrasData)) {
        setExtras(extrasData.filter((e: WidgetExtra) => e.price > 0));
      }
      if (Array.isArray(roomsData) && roomsData.length > 0) {
        setLowestPrice(Math.min(...roomsData.map((r: { price: number }) => r.price)));
      }
    }).catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <WidgetDataContext.Provider value={{ extras, lowestPrice, loading }}>
      {children}
    </WidgetDataContext.Provider>
  );
}

export function useWidgetData() {
  return useContext(WidgetDataContext);
}

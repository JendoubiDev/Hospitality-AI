"use client";

import Link from "next/link";
import { Building2, MapPin, Users, BedDouble } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { formatMoney, type BookingCurrency } from "@/lib/currency";

export type PropertyCardData = {
  id: string;
  name: string;
  address: string | null;
  heroPhoto: string | null;
  minPricePerNight: number | null;
  maxGuests: number;
  bedrooms: number;
  bookable: boolean;
  currency?: BookingCurrency;
};

export function PropertyCard({ property }: { property: PropertyCardData }) {
  const { t } = useI18n();
  const {
    id,
    name,
    address,
    heroPhoto,
    minPricePerNight,
    maxGuests,
    bedrooms,
    bookable,
    currency,
  } = property;

  const cardInner = (
    <div
      className={cn(
        "group rounded-2xl overflow-hidden border border-border bg-card transition-shadow hover:shadow-lg",
        !bookable && "opacity-80",
      )}
    >
      <div className="aspect-[4/3] bg-muted relative">
        {heroPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={heroPhoto}
            alt={name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
            <Building2 size={48} />
          </div>
        )}
        {!bookable && (
          <div className="absolute top-3 right-3 rounded-full bg-foreground/80 text-background text-xs font-semibold px-3 py-1">
            {t("host.card.soon")}
          </div>
        )}
      </div>
      <div className="p-4 space-y-2">
        <h3 className="font-semibold text-foreground text-lg leading-tight">{name}</h3>
        {address && (
          <p className="text-sm text-muted-foreground flex items-start gap-1.5">
            <MapPin size={14} className="shrink-0 mt-0.5" />
            <span className="truncate">{address}</span>
          </p>
        )}
        <div className="flex items-center gap-3 text-sm text-muted-foreground pt-1">
          <span className="inline-flex items-center gap-1">
            <Users size={14} />
            {t("host.card.maxGuests").replace("{n}", String(maxGuests))}
          </span>
          <span className="inline-flex items-center gap-1">
            <BedDouble size={14} />
            {t(bedrooms === 1 ? "host.card.bedroomsOne" : "host.card.bedroomsMany").replace(
              "{n}",
              String(bedrooms),
            )}
          </span>
        </div>
        <div className="flex items-end justify-between pt-2">
          {minPricePerNight != null ? (
            <div>
              <span className="text-xs text-muted-foreground">{t("host.card.from")}</span>
              <div className="text-xl font-bold text-foreground">
                {formatMoney(minPricePerNight!, currency ?? "EUR")}
                <span className="text-sm font-normal text-muted-foreground"> / {t("host.card.night")}</span>
              </div>
            </div>
          ) : (
            <div />
          )}
          <span className="text-sm font-medium text-primary">
            {bookable ? t("host.card.book") : t("host.card.notAvailable")} →
          </span>
        </div>
      </div>
    </div>
  );

  if (!bookable) return <div className="cursor-not-allowed">{cardInner}</div>;
  return <Link href={`/book/${id}`}>{cardInner}</Link>;
}

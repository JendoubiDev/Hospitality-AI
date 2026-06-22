"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useI18n } from "@/lib/i18n/context";
import { AccessCodesSection, type AccessUnit } from "@/components/manager/AccessCodesSection";
import { inferAccessMode, type AccessMode } from "@/lib/checkin/access-codes";
import { useDirtyForm } from "@/lib/hooks/use-dirty-form";
import { StickySaveBar } from "@/components/manager/StickySaveBar";
import { SettingsHeader } from "@/components/manager/SettingsHeader";
import { BookingLinkSection } from "@/components/manager/BookingLinkSection";
import { Card, CardContent } from "@/components/ui/card";
import { InfoPopover } from "@/components/manager/InfoPopover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TimePicker } from "@/components/ui/time-picker";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AlertCircle, Upload, X, ExternalLink, Copy, Check as CheckIcon, Building2, Palette, Clock, Users, Megaphone, Receipt, ChevronDown, Plus, Settings as SettingsIcon, KeyRound, ShieldCheck, Loader2 } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { PropertyType } from "@/lib/supabase/types";
import PropertyTypePicker from "@/components/setup/PropertyTypePicker";
import AddressAutocomplete from "@/components/setup/AddressAutocomplete";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  PRESETS,
  DEFAULT_POLICY,
  readPolicy,
  validatePolicy,
  sortTiers,
  type CancellationPolicy,
  type PolicyPreset,
  type PolicyTier,
} from "@/lib/cancellation-policy";
import { validateTiers, type LateCheckinTier } from "@/lib/types/late-checkin";
import {
  PRESETS as PAYMENT_PRESETS,
  DEFAULT_POLICY as DEFAULT_PAYMENT_POLICY,
  readPaymentPolicy,
  validatePaymentPolicy,
  describePolicy as describePaymentPolicy,
  type PaymentPolicy,
  type PaymentPolicyType,
} from "@/lib/payment-policy";
import {
  DEFAULT_BANK_TRANSFER,
  readBankTransfer,
  validateBankTransfer,
  formatIban,
  type BankTransferConfig,
} from "@/lib/bank-transfer";

type PropertyData = {
  id: string;
  name: string;
  address: string | null;
  description: string | null;
  property_type?: PropertyType;
  settings: {
    checkInTime?: string;
    checkOutTime?: string;
    houseRules?: string;
    [key: string]: unknown;
  };
};

type SectionId = "general" | "branding" | "operations" | "checkin" | "guest" | "marketing" | "tax";

// Swiss cantons (ISO 3166-2:CH codes). Names in the canton's own main language.
const SWISS_CANTONS = [
  { code: "AG", name: "Aargau" }, { code: "AI", name: "Appenzell Innerrhoden" },
  { code: "AR", name: "Appenzell Ausserrhoden" }, { code: "BE", name: "Bern" },
  { code: "BL", name: "Basel-Landschaft" }, { code: "BS", name: "Basel-Stadt" },
  { code: "FR", name: "Fribourg" }, { code: "GE", name: "Genève" },
  { code: "GL", name: "Glarus" }, { code: "GR", name: "Graubünden" },
  { code: "JU", name: "Jura" }, { code: "LU", name: "Luzern" },
  { code: "NE", name: "Neuchâtel" }, { code: "NW", name: "Nidwalden" },
  { code: "OW", name: "Obwalden" }, { code: "SG", name: "St. Gallen" },
  { code: "SH", name: "Schaffhausen" }, { code: "SO", name: "Solothurn" },
  { code: "SZ", name: "Schwyz" }, { code: "TG", name: "Thurgau" },
  { code: "TI", name: "Ticino" }, { code: "UR", name: "Uri" },
  { code: "VD", name: "Vaud" }, { code: "VS", name: "Valais" },
  { code: "ZG", name: "Zug" }, { code: "ZH", name: "Zürich" },
] as const;

function detectPaymentPreset(p: PaymentPolicy): string {
  if (p.type === "full") return "full";
  if (p.type === "deposit_pct" && p.deposit_amount === 30 && p.balance_due_days_before_checkin === 7) return "deposit-30pct-7d";
  if (p.type === "deposit_pct" && p.deposit_amount === 50 && p.balance_due_days_before_checkin === 7) return "deposit-50pct-7d";
  return "custom";
}

export default function PropertySettingsPage() {
  const { t, locale } = useI18n();
  const [property, setProperty] = useState<PropertyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<SectionId>("general");

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  // Property type — separate save path (PATCH /api/properties/[id]).
  const [propertyType, setPropertyType] = useState<PropertyType>("bnb");
  const [originalType, setOriginalType] = useState<PropertyType>("bnb");
  const [savingType, setSavingType] = useState(false);
  const [checkInTime, setCheckInTime] = useState("15:00");
  const [checkOutTime, setCheckOutTime] = useState("11:00");
  const [houseRules, setHouseRules] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [brandColor, setBrandColor] = useState("#e00016");
  const [tagline, setTagline] = useState("");
  const [wifiName, setWifiName] = useState("");
  const [wifiPassword, setWifiPassword] = useState("");
  const [localTips, setLocalTips] = useState("");
  const [hostPhone, setHostPhone] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [vatRate, setVatRate] = useState("0");
  const [vatNumber, setVatNumber] = useState("");
  const [cityTaxEnabled, setCityTaxEnabled] = useState(false);
  const [cityTaxAdultRate, setCityTaxAdultRate] = useState("");
  const [cityTaxChildRate, setCityTaxChildRate] = useState("0");
  const [cityTaxCollect, setCityTaxCollect] = useState<"online" | "onsite">("online");
  // Report month for the city-tax CSV download — not part of the dirty-form
  // (it's a query param, not saved settings). Defaults to the previous month.
  const [cityTaxReportMonth, setCityTaxReportMonth] = useState(() => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [marketingConsentEnabled, setMarketingConsentEnabled] = useState(false);
  const [cancellationPolicy, setCancellationPolicy] = useState<CancellationPolicy>(DEFAULT_POLICY);
  const [lateCheckinEnabled, setLateCheckinEnabled] = useState(false);
  const [lateCheckinTiers, setLateCheckinTiers] = useState<LateCheckinTier[]>([]);
  const [paymentPolicy, setPaymentPolicy] = useState<PaymentPolicy>(DEFAULT_PAYMENT_POLICY);
  const [paymentPreset, setPaymentPreset] = useState<string>("full");
  const [allowPayAtProperty, setAllowPayAtProperty] = useState(false);
  const [bankTransfer, setBankTransfer] = useState<BankTransferConfig>(DEFAULT_BANK_TRANSFER);
  const [conciergeFaq, setConciergeFaq] = useState<Array<{ q: string; a: string }>>([]);
  const [googleReviewLink, setGoogleReviewLink] = useState("");
  const [linkCopied, setLinkCopied] = useState(false);
  // #PR6 Automated check-in
  const [checkinType, setCheckinType] = useState<"self" | "concierge">("self");
  const [accessCode, setAccessCode] = useState("");
  const [accessInstructions, setAccessInstructions] = useState("");
  const [accessPhotos, setAccessPhotos] = useState<string[]>([]);
  // Per-unit access codes (Task 5)
  const [units, setUnits] = useState<AccessUnit[]>([]);
  const [accessMode, setAccessMode] = useState<AccessMode>("shared");
  const [perUnit, setPerUnit] = useState<Record<string, { code: string; instructions: string; photos: string[] }>>({});
  // Migration 075 — per-property booking window cap (30..540, default 540)
  const [maxBookingWindowDays, setMaxBookingWindowDays] = useState<number>(540);
  // Alloggiati Web API credentials (IT police registration)
  const [alloggiatiUser, setAlloggiatiUser] = useState("");
  const [alloggiatiPassword, setAlloggiatiPassword] = useState("");
  const [alloggiatiWsKey, setAlloggiatiWsKey] = useState("");
  const [alloggiatiSubmittedAt, setAlloggiatiSubmittedAt] = useState<string | null>(null);
  const [alloggiatiRef, setAlloggiatiRef] = useState<string | null>(null);
  const [alloggiatiTestStatus, setAlloggiatiTestStatus] = useState<"idle" | "testing" | "ok" | "fail">("idle");
  const [alloggiatiTestError, setAlloggiatiTestError] = useState<string | null>(null);
  // Migration 098 — Questura registration mode (auto = gate on submission)
  const [complianceMode, setComplianceMode] = useState<"auto" | "manual">("manual");
  // CHF end-to-end — property country + currency
  const [country, setCountry] = useState<string>("");
  const [currency, setCurrency] = useState<"EUR" | "CHF">("EUR");
  // Swiss Meldewesen — canton stored in settings JSONB (no migration needed)
  const [canton, setCanton] = useState<string>("");
  const [savedSnapshot, setSavedSnapshot] = useState("");

  const sectionRefs = useRef<Record<SectionId, HTMLDivElement | null>>({
    general: null, branding: null, operations: null, checkin: null, guest: null, marketing: null, tax: null,
  });

  const sections: { id: SectionId; labelKey: string }[] = [
    { id: "general", labelKey: "property.sectionGeneral" },
    { id: "branding", labelKey: "property.sectionBranding" },
    { id: "operations", labelKey: "property.sectionOperations" },
    { id: "checkin", labelKey: "settings.checkinSection" },
    { id: "guest", labelKey: "property.sectionGuest" },
    { id: "marketing", labelKey: "property.sectionMarketing" },
    { id: "tax", labelKey: "property.sectionTax" },
  ];

  // Intersection Observer for active section
  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    const entries = new Map<SectionId, boolean>();

    const updateActive = () => {
      // If scrolled to bottom, activate last section
      const atBottom = window.innerHeight + window.scrollY >= document.body.scrollHeight - 100;
      if (atBottom) {
        requestAnimationFrame(() => setActiveSection(sections[sections.length - 1].id));
        return;
      }
      // Otherwise find first visible section
      for (const s of sections) {
        if (entries.get(s.id)) {
          requestAnimationFrame(() => setActiveSection(s.id));
          break;
        }
      }
    };

    for (const section of sections) {
      const el = sectionRefs.current[section.id];
      if (!el) continue;
      const observer = new IntersectionObserver(
        ([entry]) => {
          entries.set(section.id, entry.isIntersecting);
          updateActive();
        },
        { rootMargin: "-20% 0px -70% 0px" }
      );
      observer.observe(el);
      observers.push(observer);
    }

    window.addEventListener("scroll", updateActive, { passive: true });
    return () => {
      observers.forEach((o) => o.disconnect());
      window.removeEventListener("scroll", updateActive);
    };
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const scrollToSection = useCallback((id: SectionId) => {
    sectionRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  useEffect(() => {
    fetch("/api/property")
      .then((r) => r.json())
      .then((data) => {
        if (data && !data.error) {
          setProperty(data);
          setName(data.name || "");
          setAddress(data.address || "");
          setDescription(data.description || "");
          const hydratedType: PropertyType = data.property_type || "bnb";
          setPropertyType(hydratedType);
          setOriginalType(hydratedType);
          setCheckInTime(data.settings?.checkInTime || "15:00");
          setCheckOutTime(data.settings?.checkOutTime || "11:00");
          setHouseRules(data.settings?.houseRules || "");
          setLogoUrl(data.settings?.logoUrl || "");
          setBrandColor(data.settings?.brandColor || "#e00016");
          setTagline(data.settings?.tagline || "");
          setWifiName(data.settings?.wifiName || "");
          setWifiPassword(data.settings?.wifiPassword || "");
          setLocalTips(data.settings?.localTips || "");
          setHostPhone(data.settings?.hostPhone || "");
          setEmergencyContact(data.settings?.emergencyContact || "");
          setVatRate(data.settings?.vatRate?.toString() || "0");
          setVatNumber(data.settings?.vatNumber || "");
          const ct = data.settings?.city_tax as { enabled?: boolean; adult_rate?: number; child_rate?: number; collect?: string } | undefined;
          setCityTaxEnabled(ct?.enabled === true);
          setCityTaxAdultRate(ct?.adult_rate != null ? String(ct.adult_rate) : "");
          setCityTaxChildRate(ct?.child_rate != null ? String(ct.child_rate) : "0");
          setCityTaxCollect(ct?.collect === "onsite" ? "onsite" : "online");
          setMarketingConsentEnabled(data.settings?.marketing_consent_enabled === true);
          setCancellationPolicy(readPolicy(data.settings || {}));
          const storedTiers = Array.isArray((data as Record<string, unknown>).late_checkin_tiers)
            ? ((data as Record<string, unknown>).late_checkin_tiers as LateCheckinTier[])
            : [];
          setLateCheckinEnabled(storedTiers.length > 0);
          setLateCheckinTiers(storedTiers);
          const pp = readPaymentPolicy(data.settings || {});
          setPaymentPolicy(pp);
          setPaymentPreset(detectPaymentPreset(pp));
          setAllowPayAtProperty(data.settings?.allow_pay_at_property === true);
          setBankTransfer(readBankTransfer(data.settings || {}));
          setConciergeFaq(Array.isArray(data.settings?.concierge_faq) ? data.settings.concierge_faq : []);
          setGoogleReviewLink(data.settings?.google_review_link || "");
          // #PR6 Automated check-in — top-level columns
          setCheckinType((data as Record<string, unknown>).checkin_type === "concierge" ? "concierge" : "self");
          const ai = (data as Record<string, unknown>).access_info as { code?: string; instructions?: string; photos?: string[] } | null;
          setAccessCode(ai?.code || "");
          setAccessInstructions(ai?.instructions || "");
          setAccessPhotos((ai as { code?: string; instructions?: string; photos?: string[] } | null)?.photos ?? []);
          const mbwd = (data as Record<string, unknown>).max_booking_window_days;
          if (typeof mbwd === "number" && mbwd >= 30 && mbwd <= 540) {
            setMaxBookingWindowDays(mbwd);
          }
          // Alloggiati Web credentials
          setAlloggiatiUser((data as Record<string, unknown>).alloggiati_ws_user as string || "");
          setAlloggiatiWsKey((data as Record<string, unknown>).alloggiati_ws_key as string || "");
          setComplianceMode((((data as Record<string, unknown>).compliance_mode as string) === "auto") ? "auto" : "manual");
          setCountry((data as Record<string, unknown>).country as string || "");
          setCurrency((data as Record<string, unknown>).currency === "CHF" ? "CHF" : "EUR");
          setCanton((data.settings as Record<string, unknown>)?.canton as string || "");
          setAlloggiatiSubmittedAt((data as Record<string, unknown>).alloggiati_submitted_at as string | null ?? null);
          setAlloggiatiRef((data as Record<string, unknown>).alloggiati_submission_ref as string | null ?? null);
          const initTiers = Array.isArray((data as Record<string, unknown>).late_checkin_tiers)
            ? ((data as Record<string, unknown>).late_checkin_tiers as LateCheckinTier[])
            : [];
          setSavedSnapshot(JSON.stringify({
            name: data.name || "", address: data.address || "", description: data.description || "",
            checkInTime: data.settings?.checkInTime || "15:00", checkOutTime: data.settings?.checkOutTime || "11:00",
            houseRules: data.settings?.houseRules || "", logoUrl: data.settings?.logoUrl || "",
            brandColor: data.settings?.brandColor || "#e00016", tagline: data.settings?.tagline || "",
            wifiName: data.settings?.wifiName || "", wifiPassword: data.settings?.wifiPassword || "",
            localTips: data.settings?.localTips || "", hostPhone: data.settings?.hostPhone || "",
            emergencyContact: data.settings?.emergencyContact || "", vatRate: data.settings?.vatRate?.toString() || "0",
            vatNumber: data.settings?.vatNumber || "",
            cityTaxEnabled: (data.settings?.city_tax as { enabled?: boolean } | undefined)?.enabled === true,
            cityTaxAdultRate: (data.settings?.city_tax as { adult_rate?: number } | undefined)?.adult_rate != null ? String((data.settings?.city_tax as { adult_rate?: number }).adult_rate) : "",
            cityTaxChildRate: (data.settings?.city_tax as { child_rate?: number } | undefined)?.child_rate != null ? String((data.settings?.city_tax as { child_rate?: number }).child_rate) : "0",
            cityTaxCollect: (data.settings?.city_tax as { collect?: string } | undefined)?.collect === "onsite" ? "onsite" : "online",
            marketingConsentEnabled: data.settings?.marketing_consent_enabled === true,
            cancellationPolicy: JSON.stringify(readPolicy(data.settings || {})),
            paymentPolicy: JSON.stringify(readPaymentPolicy(data.settings || {})),
            allowPayAtProperty: data.settings?.allow_pay_at_property === true,
            bankTransfer: JSON.stringify(readBankTransfer(data.settings || {})),
            conciergeFaq: JSON.stringify(Array.isArray(data.settings?.concierge_faq) ? data.settings.concierge_faq : []),
            googleReviewLink: data.settings?.google_review_link || "",
            lateCheckinEnabled: initTiers.length > 0,
            lateCheckinTiers: JSON.stringify(initTiers),
            checkinType: (data as Record<string, unknown>).checkin_type === "concierge" ? "concierge" : "self",
            accessCode: ai?.code || "",
            accessInstructions: ai?.instructions || "",
            accessPhotos: JSON.stringify(ai?.photos ?? []),
            accessMode: "shared",
            perUnit: "{}",
            maxBookingWindowDays: typeof mbwd === "number" ? mbwd : 540,
            complianceMode: (((data as Record<string, unknown>).compliance_mode as string) === "auto") ? "auto" : "manual",
            country: (data as Record<string, unknown>).country as string || "",
            currency: (data as Record<string, unknown>).currency === "CHF" ? "CHF" : "EUR",
            canton: (data.settings as Record<string, unknown>)?.canton as string || "",
          }));
        }
      })
      .catch(() => setError("Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  // Load active rooms to seed per-unit access code state
  useEffect(() => {
    if (!property?.id) return;
    fetch(`/api/rooms?propertyId=${property.id}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((rooms: Array<{ id: string; name: string; active?: boolean; access_info: { code?: string; instructions?: string; photos?: string[] } | null }>) => {
        const active = rooms.filter((r) => r.active !== false);
        setUnits(active.map((r) => ({ roomId: r.id, name: r.name })));
        const loadedPerUnit = Object.fromEntries(active.map((r) => [r.id, { code: r.access_info?.code ?? "", instructions: r.access_info?.instructions ?? "", photos: r.access_info?.photos ?? [] }]));
        setPerUnit(loadedPerUnit);
        const propAccess = accessCode || accessInstructions ? { code: accessCode, instructions: accessInstructions } : null;
        const loadedMode = inferAccessMode(propAccess, active.map((r) => ({ id: r.id, access_info: r.access_info })));
        setAccessMode(loadedMode);
        // Sync saved baseline so dirty-detection doesn't false-positive on load.
        // The property effect seeds savedSnapshot with placeholder values ("shared" / "{}").
        // The loaded values ARE the persisted baseline, so merge them in using the same
        // serialisation that currentSnapshot uses (accessMode as string, perUnit as JSON.stringify).
        setSavedSnapshot((prev) => {
          try {
            const parsed = JSON.parse(prev || "{}");
            return JSON.stringify({ ...parsed, accessMode: loadedMode, perUnit: JSON.stringify(loadedPerUnit) });
          } catch {
            return prev;
          }
        });
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [property?.id]);

  const currentSnapshot = useMemo(() => JSON.stringify({
    name, address, description, checkInTime, checkOutTime, houseRules, logoUrl,
    brandColor, tagline, wifiName, wifiPassword, localTips, hostPhone,
    emergencyContact, vatRate, vatNumber, cityTaxEnabled, cityTaxAdultRate, cityTaxChildRate, cityTaxCollect, marketingConsentEnabled,
    cancellationPolicy: JSON.stringify(cancellationPolicy),
    paymentPolicy: JSON.stringify(paymentPolicy),
    allowPayAtProperty,
    bankTransfer: JSON.stringify(bankTransfer),
    conciergeFaq: JSON.stringify(conciergeFaq), googleReviewLink,
    lateCheckinEnabled,
    lateCheckinTiers: JSON.stringify(lateCheckinTiers),
    checkinType, accessCode, accessInstructions, accessPhotos: JSON.stringify(accessPhotos), accessMode, perUnit: JSON.stringify(perUnit),
    maxBookingWindowDays, complianceMode, country, currency, canton,
  }), [name, address, description, checkInTime, checkOutTime, houseRules, logoUrl,
    brandColor, tagline, wifiName, wifiPassword, localTips, hostPhone,
    emergencyContact, vatRate, vatNumber, cityTaxEnabled, cityTaxAdultRate, cityTaxChildRate, cityTaxCollect, marketingConsentEnabled,
    cancellationPolicy, paymentPolicy, allowPayAtProperty, bankTransfer, conciergeFaq, googleReviewLink,
    lateCheckinEnabled, lateCheckinTiers,
    checkinType, accessCode, accessInstructions, accessPhotos, accessMode, perUnit,
    maxBookingWindowDays, complianceMode, country, currency, canton]);
  const isDirty = useDirtyForm(currentSnapshot, savedSnapshot);

  const typeDirty = propertyType !== originalType;

  const handleSaveType = async () => {
    if (!property || !typeDirty) return;
    setSavingType(true);
    try {
      const res = await fetch(`/api/properties/${property.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyType }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Couldn't update property type. Please try again.");
        return;
      }
      setOriginalType(propertyType);
      toast.success(t("property.typeUpdated"));
    } catch {
      toast.error(t("property.toastNetworkError"));
    } finally {
      setSavingType(false);
    }
  };

  const handleSave = async () => {
    if (!property) return;
    const policyError = validatePolicy(cancellationPolicy);
    if (policyError) {
      toast.error(policyError);
      return;
    }
    const paymentError = validatePaymentPolicy(paymentPolicy);
    if (paymentError) {
      toast.error(paymentError);
      return;
    }
    const bankError = validateBankTransfer(bankTransfer);
    if (bankError) {
      toast.error(bankError);
      return;
    }
    if (lateCheckinEnabled && lateCheckinTiers.length > 0) {
      const tierError = validateTiers(lateCheckinTiers);
      if (tierError) {
        toast.error(`${t("settings.lateCheckin.title")}: ${tierError}`);
        return;
      }
    }
    setSaving(true);
    try {
      const res = await fetch("/api/property", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name, address, description,
          settings: { ...property.settings, checkInTime, checkOutTime, houseRules, logoUrl, brandColor, tagline, wifiName, wifiPassword, localTips, hostPhone, emergencyContact, vatRate: Number(vatRate), vatNumber, marketing_consent_enabled: marketingConsentEnabled, cancellation_policy: { ...cancellationPolicy, tiers: sortTiers(cancellationPolicy.tiers) }, payment_policy: paymentPolicy, allow_pay_at_property: allowPayAtProperty, bank_transfer: bankTransfer, concierge_faq: conciergeFaq, google_review_link: googleReviewLink, city_tax: cityTaxEnabled ? { enabled: true, adult_rate: Number(cityTaxAdultRate) || 0, child_rate: Number(cityTaxChildRate) || 0, collect: cityTaxCollect } : { enabled: false, adult_rate: 0, child_rate: 0, collect: cityTaxCollect }, canton: canton || null },
          late_checkin_tiers: lateCheckinEnabled && lateCheckinTiers.length > 0 ? lateCheckinTiers : null,
          // #PR6 Automated check-in top-level columns
          checkin_type: checkinType,
          // access_info is now written exclusively by /api/manager/property-access-codes
          // (single writer). Do NOT include it here — that endpoint handles both
          // self (shared / per_unit) and concierge (force-null) modes.
          max_booking_window_days: maxBookingWindowDays,
          // Alloggiati Web credentials (only save user; password only sent if changed)
          alloggiati_ws_user: alloggiatiUser || null,
          ...(alloggiatiPassword ? { alloggiati_ws_password: alloggiatiPassword } : {}),
          alloggiati_ws_key: alloggiatiWsKey || null,
          compliance_mode: complianceMode,
          country: country || null,
          currency,
        }),
      });
      if (!res.ok) {
        toast.error(t("property.toastSaveFailed"));
        return;
      }

      // Write access codes via dedicated endpoint (single writer for access_info + room access_info)
      const accRes = await fetch("/api/manager/property-access-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: property.id,
          mode: checkinType !== "self" ? "shared" : (units.length > 1 ? accessMode : "shared"),
          shared: checkinType === "self" ? { code: accessCode, instructions: accessInstructions, photos: accessPhotos } : { code: "", instructions: "", photos: [] },
          units: units.map((u) => ({ roomId: u.roomId, code: perUnit[u.roomId]?.code ?? "", instructions: perUnit[u.roomId]?.instructions ?? "", photos: perUnit[u.roomId]?.photos ?? [] })),
        }),
      });
      if (!accRes.ok) {
        toast.error(t("property.toastSaveFailed"));
        return;
      }

      setSavedSnapshot(currentSnapshot);
      toast.success(t("toast.settingsSaved"));
    } catch {
      toast.error(t("property.toastSaveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handlePaymentPresetChange = (preset: string) => {
    setPaymentPreset(preset);
    if (preset === "custom") {
      // keep current values, just switch UI mode
      if (paymentPolicy.type === "full") {
        setPaymentPolicy({ type: "deposit_pct", deposit_amount: 30, balance_due_days_before_checkin: 7 });
      }
    } else {
      setPaymentPolicy(PAYMENT_PRESETS[preset]);
    }
  };

  const handlePresetChange = (preset: PolicyPreset) => {
    if (preset === "custom") {
      setCancellationPolicy({
        type: "tiered",
        preset: "custom",
        tiers: cancellationPolicy.tiers.length > 0 ? cancellationPolicy.tiers : [
          { days_before_checkin: 14, refund_percent: 100 },
          { days_before_checkin: 7, refund_percent: 50 },
          { days_before_checkin: 0, refund_percent: 0 },
        ],
        custom_text: cancellationPolicy.custom_text || null,
      });
    } else {
      setCancellationPolicy(PRESETS[preset]);
    }
  };

  const updateTier = (i: number, patch: Partial<PolicyTier>) => {
    setCancellationPolicy({
      ...cancellationPolicy,
      tiers: cancellationPolicy.tiers.map((t, j) => (j === i ? { ...t, ...patch } : t)),
    });
  };

  const removeTier = (i: number) => {
    setCancellationPolicy({
      ...cancellationPolicy,
      tiers: cancellationPolicy.tiers.filter((_, j) => j !== i),
    });
  };

  const addTier = () => {
    setCancellationPolicy({
      ...cancellationPolicy,
      tiers: [...cancellationPolicy.tiers, { days_before_checkin: 0, refund_percent: 0 }],
    });
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-8 w-24 rounded-full shrink-0" />)}
        </div>
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}><CardContent className="space-y-4"><Skeleton className="h-5 w-36" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></CardContent></Card>
        ))}
      </div>
    );
  }

  if (error) {
    return <Alert variant="destructive"><AlertCircle className="h-4 w-4" /><AlertTitle>{t("alert.error")}</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>;
  }

  return (
    <div className="space-y-3">
      <SettingsHeader icon={SettingsIcon} title={t("settings.property")} subtitle={t("settings.propertySubtitle")} />
      {/* ── Section Nav (mobile: scrollable pills, desktop: sticky sidebar handled by scroll) ── */}
      <nav className="hidden gap-1.5 overflow-x-auto pb-1 lg:sticky lg:top-20 lg:z-10 lg:bg-background lg:py-2" aria-label="Property sections">
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => scrollToSection(s.id)}
            className={cn(
              "px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors whitespace-nowrap shrink-0",
              activeSection === s.id
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground bg-muted/50"
            )}
          >
            {t(s.labelKey as Parameters<typeof t>[0])}
          </button>
        ))}
      </nav>


      {/* ══════ GENERAL ══════ */}
      <div ref={(el) => { sectionRefs.current.general = el; }} className="scroll-mt-24">
        <Card>
          <details className="group" open>
          <summary className="flex items-center gap-3 px-5 py-4 relative cursor-pointer lg:cursor-default list-none [&::-webkit-details-marker]:hidden">
            <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <Building2 size={18} className="text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground text-base">{t("property.generalInfo")}</h3>
              <p className="text-sm text-muted-foreground">{t("home.setupPropertyDesc")}</p>
            </div>
            <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>
          <CardContent className="px-5 pb-5 pt-2 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prop-name">{t("property.name")}</Label>
              <Input id="prop-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prop-address">{t("property.address")}</Label>
              <AddressAutocomplete
                id="prop-address"
                value={address}
                onChange={(v) => setAddress(v)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prop-description">{t("property.description")}</Label>
              <Textarea id="prop-description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="prop-country">{t("property.country")}</Label>
                <Select
                  value={country || "__none__"}
                  onValueChange={(v) => {
                    const val = v === "__none__" ? "" : v;
                    setCountry(val);
                    if (val === "CH") setCurrency("CHF");
                    else if (val !== "") setCurrency("EUR");
                  }}
                >
                  <SelectTrigger id="prop-country">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">—</SelectItem>
                    <SelectItem value="IT">Italia</SelectItem>
                    <SelectItem value="CH">Svizzera / Switzerland</SelectItem>
                    <SelectItem value="DE">Deutschland / Germany</SelectItem>
                    <SelectItem value="FR">France</SelectItem>
                    <SelectItem value="AT">Österreich / Austria</SelectItem>
                    <SelectItem value="ES">España / Spain</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="prop-currency">{t("property.currency")}</Label>
                <Select
                  value={currency}
                  onValueChange={(v) => setCurrency(v as "EUR" | "CHF")}
                >
                  <SelectTrigger id="prop-currency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EUR">EUR — Euro</SelectItem>
                    <SelectItem value="CHF">CHF — Swiss Franc</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">{t("property.currencyHint")}</p>
              </div>
            </div>

            <Separator className="my-2" />

            <div className="space-y-3">
              <div>
                <Label>{t("property.typeLabel")}</Label>
              </div>
              <PropertyTypePicker
                selectedType={propertyType}
                onChange={(typ) => setPropertyType(typ)}
              />
              {typeDirty && (
                <div className="flex justify-end">
                  <Button onClick={handleSaveType} disabled={savingType} size="sm">
                    {savingType ? t("common.saving") : t("property.saveType")}
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
          </details>
        </Card>
      </div>

      {/* ══════ BRANDING ══════ */}
      <div ref={(el) => { sectionRefs.current.branding = el; }} className="scroll-mt-24">
        <Card>
          <details className="group">
          <summary className="flex items-center gap-3 px-5 py-4 relative cursor-pointer lg:cursor-default list-none [&::-webkit-details-marker]:hidden">
            <div className="h-9 w-9 rounded-lg bg-violet-500/10 flex items-center justify-center shrink-0">
              <Palette size={18} className="text-violet-500" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground text-base">{t("property.branding")}</h3>
              <p className="text-sm text-muted-foreground">{t("home.uploadLogoDesc")}</p>
            </div>
            <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>
          <CardContent className="px-5 pb-5 pt-2 space-y-4">
            <Alert variant="info">
              <AlertCircle size={16} />
              <AlertDescription>{t("property.brandingScopeNote")}</AlertDescription>
            </Alert>
            <div className="space-y-2">
              <Label>{t("property.logo")}</Label>
              <div className="flex items-center gap-4">
                {logoUrl ? (
                  <div className="relative">
                    <img src={logoUrl} alt="Logo" className="h-16 w-16 rounded-xl object-cover border border-border" />
                    <button onClick={() => setLogoUrl("")} className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center" aria-label={t("common.delete")}>
                      <X size={10} />
                    </button>
                  </div>
                ) : (
                  <div className="h-16 w-16 rounded-xl border-2 border-dashed border-border flex items-center justify-center text-muted-foreground">
                    <Upload size={20} />
                  </div>
                )}
                <div className="flex-1">
                  <label className="cursor-pointer">
                    <Button variant="outline" size="sm" asChild disabled={uploadingLogo}>
                      <span>{uploadingLogo ? t("property.uploading") : t("property.uploadLogo")}</span>
                    </Button>
                    <input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="sr-only" onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 5 * 1024 * 1024) { toast.error(t("property.fileTooLarge")); return; }
                      setUploadingLogo(true);
                      try {
                        const formData = new FormData();
                        formData.append("file", file);
                        formData.append("roomId", "branding");
                        const res = await fetch("/api/upload", { method: "POST", body: formData });
                        const data = await res.json();
                        if (data.url) { setLogoUrl(data.url); toast.success(t("property.logoUploaded")); }
                        else toast.error(t("property.uploadFailed"));
                      } catch { toast.error(t("property.uploadFailed")); }
                      setUploadingLogo(false);
                      e.target.value = "";
                    }} />
                  </label>
                  <p className="text-xs text-muted-foreground mt-1">{t("property.logoFormats")}</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="brand-color">{t("property.brandColor")}</Label>
                <div className="flex items-center gap-3">
                  <input type="color" id="brand-color" value={brandColor} onChange={(e) => setBrandColor(e.target.value)} className="h-10 w-10 rounded-lg border border-input cursor-pointer" />
                  <Input value={brandColor} onChange={(e) => setBrandColor(e.target.value)} className="flex-1 font-mono" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="tagline">{t("property.tagline")}</Label>
                <Input id="tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Boutique Rooms · Toscana" />
              </div>
            </div>
            {/* Preview */}
            <div className="rounded-xl border border-border p-4 bg-muted/30">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">{t("property.preview")}</p>
              <div className="flex items-center gap-3">
                {logoUrl ? (
                  <img src={logoUrl} alt="Logo" className="h-10 w-10 rounded-lg object-cover" />
                ) : (
                  <div className="h-10 w-10 rounded-lg flex items-center justify-center text-sm font-bold text-white" style={{ backgroundColor: brandColor }}>
                    {name ? name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase() : "B"}
                  </div>
                )}
                <div>
                  <div className="font-bold text-foreground">{name || t("property.propertyName")}</div>
                  <div className="text-xs text-muted-foreground">{tagline || t("property.yourTagline")}</div>
                </div>
              </div>
            </div>
          </CardContent>
          </details>
        </Card>
      </div>

      {/* ══════ OPERATIONS ══════ */}
      <div ref={(el) => { sectionRefs.current.operations = el; }} className="scroll-mt-24">
        <Card>
          <details className="group">
          <summary className="flex items-center gap-3 px-5 py-4 relative cursor-pointer lg:cursor-default list-none [&::-webkit-details-marker]:hidden">
            <div className="h-9 w-9 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0">
              <Clock size={18} className="text-amber-500" />
            </div>

            <div>
              <h3 className="font-semibold text-foreground text-base">{t("property.sectionOperations")}</h3>
              <p className="text-sm text-muted-foreground">{t("home.setTimesDesc")}</p>
            </div>
            <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>
          <CardContent className="px-5 pb-5 pt-2 space-y-6">
            {/* Check-in/out */}
            <div className="space-y-4">
              <h4 className="text-sm font-medium text-foreground">{t("property.checkInOut")}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="checkin-time">{t("property.checkInTime")}</Label>
                  <TimePicker id="checkin-time" value={checkInTime} onValueChange={setCheckInTime} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="checkout-time">{t("property.checkOutTime")}</Label>
                  <TimePicker id="checkout-time" value={checkOutTime} onValueChange={setCheckOutTime} />
                </div>
              </div>
            </div>

            <Separator />

            {/* House Rules */}
            <div className="space-y-4">
              <h4 className="text-sm font-medium text-foreground">{t("property.houseRules")}</h4>
              <div className="space-y-2">
                <Label htmlFor="house-rules">{t("property.rulesLabel")}</Label>
                <Textarea id="house-rules" rows={5} value={houseRules} onChange={(e) => setHouseRules(e.target.value)} />
              </div>
            </div>

            <Separator />

            {/* Late check-in tiers */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h4 className="text-sm font-medium text-foreground">{t("settings.lateCheckin.title")}</h4>
                  <p className="text-xs text-muted-foreground mt-1">{t("settings.lateCheckin.desc")}</p>
                </div>
                <Switch
                  checked={lateCheckinEnabled}
                  onCheckedChange={(v) => {
                    setLateCheckinEnabled(v);
                    if (!v) setLateCheckinTiers([]);
                  }}
                />
              </div>

              {lateCheckinEnabled && (() => {
                // Per-row validation: surfaces which specific tier breaks
                // before the user hits Save. The save flow still calls
                // validateTiers as a safety net, but inline highlighting
                // tells the host where to look without reading a toast.
                const rowErrors: Array<{ from?: boolean; to?: boolean; overlap?: boolean; msg: string } | null> =
                  lateCheckinTiers.map((tier, idx) => {
                    if (tier.from && tier.to && tier.from >= tier.to) {
                      return { from: true, to: true, msg: t("settings.lateCheckin.errorFromBeforeTo") };
                    }
                    if (idx > 0 && tier.from && lateCheckinTiers[idx - 1]?.to && tier.from < lateCheckinTiers[idx - 1].to) {
                      return { from: true, overlap: true, msg: t("settings.lateCheckin.errorOverlap") };
                    }
                    return null;
                  });
                return (
                // Nested-panel pattern (Card with subtle muted background +
                // no shadow). Uses DS Card so rounded radius, border, and
                // padding all come from --radius-card / --card-padding
                // tokens — no hardcoded `rounded-xl` / `p-4` here.
                <Card className="bg-muted/30 shadow-none">
                  <CardContent className="space-y-3">
                    {lateCheckinTiers.length === 0 && (
                      <p className="text-sm text-muted-foreground">{t("settings.lateCheckin.noTiers")}</p>
                    )}
                    {lateCheckinTiers.map((tier, i) => (
                      <div key={i} className="space-y-1">
                      <div className="flex items-center gap-3 flex-wrap">
                        <div className="flex items-center gap-2 shrink-0">
                          <Label className="text-sm text-muted-foreground whitespace-nowrap">{t("settings.lateCheckin.from")}</Label>
                          <TimePicker
                            value={tier.from}
                            onValueChange={(v) => {
                              const updated = [...lateCheckinTiers];
                              updated[i] = { ...updated[i], from: v };
                              setLateCheckinTiers(updated);
                            }}
                            className={rowErrors[i]?.from ? "border-destructive" : undefined}
                          />
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Label className="text-sm text-muted-foreground whitespace-nowrap">{t("settings.lateCheckin.to")}</Label>
                          <TimePicker
                            value={tier.to}
                            onValueChange={(v) => {
                              const updated = [...lateCheckinTiers];
                              updated[i] = { ...updated[i], to: v };
                              setLateCheckinTiers(updated);
                            }}
                            className={rowErrors[i]?.to ? "border-destructive" : undefined}
                          />
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Label className="text-sm text-muted-foreground whitespace-nowrap">{t("settings.lateCheckin.fee")}</Label>
                          <Input
                            type="number"
                            min="0"
                            step="1"
                            // Show empty string when fee is 0 so the placeholder
                            // shows through. Using `value={0}` made the input
                            // start with "0" and any keystroke produced "030"
                            // because the cursor landed after the placeholder.
                            value={tier.fee === 0 ? "" : tier.fee}
                            placeholder="0"
                            onChange={(e) => {
                              const v = e.target.value;
                              const updated = [...lateCheckinTiers];
                              updated[i] = { ...updated[i], fee: v === "" ? 0 : Number(v) };
                              setLateCheckinTiers(updated);
                            }}
                          />
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setLateCheckinTiers(lateCheckinTiers.filter((_, j) => j !== i))}
                          aria-label={t("common.delete")}
                        >
                          <X />
                        </Button>
                      </div>
                      {rowErrors[i] && (
                        <p className="text-xs text-destructive pl-2">{rowErrors[i]?.msg}</p>
                      )}
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setLateCheckinTiers([...lateCheckinTiers, { from: "20:00", to: "22:00", fee: 0 }])}
                      >
                        <Plus /> {t("settings.lateCheckin.addTier")}
                      </Button>
                      {lateCheckinTiers.length > 0 && (
                        <Badge variant="secondary">{lateCheckinTiers.length}</Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
                );
              })()}
            </div>

            <Separator />

            {/* Booking window — how far ahead guests may book.
                Lives under Operativo (not Check-in) because it's a
                booking-time policy, not an arrival mechanism. */}
            <div className="space-y-2 pl-3 border-l-2 border-indigo-500/30">
              <Label htmlFor="booking-window-days">
                {t("property.bookingWindow")}
              </Label>
              <div className="flex items-center gap-3">
                <Input
                  id="booking-window-days"
                  type="number"
                  min={30}
                  max={540}
                  step={1}
                  value={maxBookingWindowDays}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    if (Number.isFinite(n)) setMaxBookingWindowDays(n);
                  }}
                  className="w-32"
                />
                <span className="text-xs text-muted-foreground">
                  ≈ {Math.round(maxBookingWindowDays / 30)} months
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Max 540 (~18 months). Lower this if you don&apos;t want guests booking far ahead — e.g. 180 for 6 months.
              </p>
            </div>

            <Separator />

            {/* Cancellation */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-medium text-foreground">{t("property.cancellation")}</h4>
                <InfoPopover
                  title={t("property.cancellationHowTo")}
                  steps={[t("property.cancellationStep1"), t("property.cancellationStep2"), t("property.cancellationStep3"), t("property.cancellationStep4")]}
                  note={t("property.cancellationNote")}
                />
              </div>
              <div className="space-y-2">
                <Label>{t("property.policyLabel")}</Label>
                <Select value={cancellationPolicy.preset} onValueChange={(v) => handlePresetChange(v as PolicyPreset)}>
                  <SelectTrigger><SelectValue placeholder={t("property.policyPlaceholder")} /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="flex-48h">{t("property.flexible48h")}</SelectItem>
                    <SelectItem value="flex-7d">{t("property.flexible7d")}</SelectItem>
                    <SelectItem value="flex-14d">{t("property.flexible14d")}</SelectItem>
                    <SelectItem value="non-refundable">{t("property.nonRefundable")}</SelectItem>
                    <SelectItem value="custom">{t("property.cancellationCustom")}</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">{t("property.cancellationHint")}</p>
              </div>

              {cancellationPolicy.preset === "custom" && (
                <div className="space-y-3 rounded-xl border border-border p-4 bg-muted/30">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium">{t("property.refundTiers")}</Label>
                    <Badge variant="secondary" className="text-xs">{cancellationPolicy.tiers.length}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{t("property.refundTiersHint")}</p>
                  <div className="space-y-2">
                    {cancellationPolicy.tiers.map((tier, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <Input
                          type="number"
                          min="0"
                          value={tier.days_before_checkin}
                          onChange={(e) => updateTier(i, { days_before_checkin: Number(e.target.value) })}
                          className="w-20"
                        />
                        <span className="text-xs text-muted-foreground whitespace-nowrap">{t("property.daysBeforeCheckin")}</span>
                        <span className="text-muted-foreground">→</span>
                        <Input
                          type="number"
                          min="0"
                          max="100"
                          value={tier.refund_percent}
                          onChange={(e) => updateTier(i, { refund_percent: Number(e.target.value) })}
                          className="w-20"
                        />
                        <span className="text-xs text-muted-foreground">%</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => removeTier(i)}
                          aria-label={t("common.delete")}
                          disabled={cancellationPolicy.tiers.length === 1}
                        >
                          <X />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={addTier}>
                    <Plus /> {t("property.addTier")}
                  </Button>
                  <div className="space-y-1.5 pt-2 border-t border-border">
                    <Label htmlFor="cancel-custom-text" className="text-xs">{t("property.customPolicyText")}</Label>
                    <Textarea
                      id="cancel-custom-text"
                      rows={2}
                      value={cancellationPolicy.custom_text || ""}
                      onChange={(e) => setCancellationPolicy({ ...cancellationPolicy, custom_text: e.target.value })}
                      placeholder={t("property.customPolicyPlaceholder")}
                    />
                  </div>
                </div>
              )}
            </div>

            <Separator />

            {/* Payment Policy */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-medium text-foreground">{t("property.paymentPolicy")}</h4>
              </div>
              <div className="space-y-2">
                <Label>{t("property.paymentPolicyLabel")}</Label>
                <Select value={paymentPreset} onValueChange={handlePaymentPresetChange}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full">{t("property.paymentFull")}</SelectItem>
                    <SelectItem value="deposit-30pct-7d">{t("property.payment30pct7d")}</SelectItem>
                    <SelectItem value="deposit-50pct-7d">{t("property.payment50pct7d")}</SelectItem>
                    <SelectItem value="custom">{t("property.paymentCustom")}</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">{describePaymentPolicy(paymentPolicy, currency)}</p>
              </div>

              {paymentPreset === "custom" && (
                <div className="space-y-3 rounded-xl border border-border p-4 bg-muted/30">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">{t("property.depositType")}</Label>
                      <Select
                        value={paymentPolicy.type}
                        onValueChange={(v) => setPaymentPolicy({ ...paymentPolicy, type: v as PaymentPolicyType })}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="deposit_pct">{t("property.depositPct")}</SelectItem>
                          <SelectItem value="deposit_fixed">{t("property.depositFixed")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">
                        {paymentPolicy.type === "deposit_pct" ? t("property.depositPercent") : t("property.depositEuros")}
                      </Label>
                      <Input
                        type="number"
                        min="1"
                        max={paymentPolicy.type === "deposit_pct" ? 100 : undefined}
                        value={paymentPolicy.deposit_amount}
                        onChange={(e) => setPaymentPolicy({ ...paymentPolicy, deposit_amount: Number(e.target.value) })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">{t("property.balanceDueDays")}</Label>
                      <Input
                        type="number"
                        min="0"
                        value={paymentPolicy.balance_due_days_before_checkin}
                        onChange={(e) => setPaymentPolicy({ ...paymentPolicy, balance_due_days_before_checkin: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="payment-custom-text" className="text-xs">{t("property.paymentAddendum")}</Label>
                    <Textarea
                      id="payment-custom-text"
                      rows={2}
                      value={paymentPolicy.description || ""}
                      onChange={(e) => setPaymentPolicy({ ...paymentPolicy, description: e.target.value })}
                      placeholder={t("property.paymentAddendumPlaceholder")}
                    />
                  </div>
                </div>
              )}
              <p className="text-xs text-muted-foreground">{t("property.paymentHint")}</p>

              <div className="flex items-center justify-between gap-4 pt-3 border-t border-border">
                <div>
                  <Label>{t("property.payAtPropertyLabel")}</Label>
                  <p className="text-xs text-muted-foreground mt-1">{t("property.payAtPropertyDesc")}</p>
                </div>
                <Switch checked={allowPayAtProperty} onCheckedChange={setAllowPayAtProperty} />
              </div>

              {/* Bank transfer (IBAN) */}
              <div className="pt-3 border-t border-border space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <Label>{t("property.bankTransferLabel")}</Label>
                    <p className="text-xs text-muted-foreground mt-1">{t("property.bankTransferDesc")}</p>
                  </div>
                  <Switch
                    checked={bankTransfer.enabled}
                    onCheckedChange={(v) => setBankTransfer({ ...bankTransfer, enabled: v })}
                  />
                </div>
                {bankTransfer.enabled && (
                  <div className="rounded-xl border border-border p-4 bg-muted/30 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="bt-iban" className="text-xs">{t("property.bankIban")}</Label>
                        <Input
                          id="bt-iban"
                          value={formatIban(bankTransfer.iban)}
                          onChange={(e) => setBankTransfer({ ...bankTransfer, iban: e.target.value.replace(/\s+/g, "") })}
                          placeholder="IT60 X054 2811 1010 0000 0123 456"
                          className="font-mono"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="bt-holder" className="text-xs">{t("property.bankHolder")}</Label>
                        <Input
                          id="bt-holder"
                          value={bankTransfer.account_holder}
                          onChange={(e) => setBankTransfer({ ...bankTransfer, account_holder: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="bt-bank" className="text-xs">{t("property.bankName")}</Label>
                        <Input
                          id="bt-bank"
                          value={bankTransfer.bank_name || ""}
                          onChange={(e) => setBankTransfer({ ...bankTransfer, bank_name: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="bt-bic" className="text-xs">{t("property.bankBic")}</Label>
                        <Input
                          id="bt-bic"
                          value={bankTransfer.bic || ""}
                          onChange={(e) => setBankTransfer({ ...bankTransfer, bic: e.target.value.toUpperCase() })}
                          placeholder="UNCRITMM"
                          className="font-mono"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="bt-deadline" className="text-xs">{t("property.bankDeadline")}</Label>
                        <Input
                          id="bt-deadline"
                          type="number"
                          min="1"
                          max="30"
                          value={bankTransfer.deadline_days}
                          onChange={(e) => setBankTransfer({ ...bankTransfer, deadline_days: Number(e.target.value) })}
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="bt-instructions" className="text-xs">{t("property.bankInstructions")}</Label>
                      <Textarea
                        id="bt-instructions"
                        rows={2}
                        value={bankTransfer.instructions || ""}
                        onChange={(e) => setBankTransfer({ ...bankTransfer, instructions: e.target.value })}
                        placeholder={t("property.bankInstructionsPlaceholder")}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">{t("property.bankHint")}</p>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
          </details>
        </Card>
      </div>

      {/* ══════ CHECK-IN ══════ */}
      <div ref={(el) => { sectionRefs.current.checkin = el; }} className="scroll-mt-24">
        <Card>
          <details className="group">
          <summary className="flex items-center gap-3 px-5 py-4 relative cursor-pointer lg:cursor-default list-none [&::-webkit-details-marker]:hidden">
            <div className="h-9 w-9 rounded-lg bg-indigo-500/10 flex items-center justify-center shrink-0">
              <KeyRound size={18} className="text-indigo-500" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground text-base">{t("settings.checkinSection")}</h3>
              <p className="text-sm text-muted-foreground">{t("settings.checkinType")}</p>
            </div>
            <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>
          <CardContent className="px-5 pb-5 pt-2 space-y-6">

            {/* A. Check-in type */}
            <div className="space-y-3">
              <Label>{t("settings.checkinType")}</Label>
              <RadioGroup
                value={checkinType}
                onValueChange={(v) => setCheckinType(v as "self" | "concierge")}
                className="gap-3"
              >
                <label className="flex items-start gap-3 rounded-xl border border-border p-4 cursor-pointer has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5 transition-colors">
                  <RadioGroupItem value="self" className="mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{t("settings.checkinSelf")}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{t("settings.checkinSelfDesc")}</p>
                  </div>
                </label>
                <label className="flex items-start gap-3 rounded-xl border border-border p-4 cursor-pointer has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5 transition-colors">
                  <RadioGroupItem value="concierge" className="mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{t("settings.checkinConcierge")}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{t("settings.checkinConciergeDesc")}</p>
                  </div>
                </label>
              </RadioGroup>
            </div>

            {/* B. Access info defaults — self check-in only. The fields hold
                no meaning in concierge mode (the host meets the guest in
                person, no lockbox code is shared via email). Hiding (rather
                than disabling) keeps the form scannable and matches the
                helper text below the textarea which explicitly says
                "Inviato 24h prima per gli ospiti con self check-in". */}
            {checkinType === "self" && (
              <>
                <Separator />
                <AccessCodesSection
                  locale={locale}
                  units={units}
                  mode={accessMode}
                  onModeChange={setAccessMode}
                  propertyId={property!.id}
                  shared={{ code: accessCode, instructions: accessInstructions, photos: accessPhotos }}
                  onSharedChange={(v) => { setAccessCode(v.code); setAccessInstructions(v.instructions); setAccessPhotos(v.photos); }}
                  perUnit={perUnit}
                  onPerUnitChange={(roomId, v) => setPerUnit((p) => ({ ...p, [roomId]: v }))}
                />
              </>
            )}


          </CardContent>
          </details>
        </Card>
      </div>

      {/* ══════ ALLOGGIATI WEB (Italy) ══════
          Legacy properties (country not yet confirmed, "") keep seeing Alloggiati —
          every current host is Italian; gating to IT-only would hide live compliance
          settings from them. Once country="CH" is set, this section disappears and
          the Meldewesen section below is shown instead. */}
      {(country === "IT" || country === "") && (
      <div className="scroll-mt-24">
        <Card>
          <details className="group">
          <summary className="flex items-center gap-3 px-5 py-4 relative cursor-pointer lg:cursor-default list-none [&::-webkit-details-marker]:hidden">
            <div className="h-9 w-9 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
              <ShieldCheck size={18} className="text-blue-500" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground text-base">{t("alloggiati.title")}</h3>
              <p className="text-sm text-muted-foreground">{t("alloggiati.desc")}</p>
            </div>
            <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>
          <CardContent className="px-5 pb-5 pt-2 space-y-5">
            <p className="text-sm text-muted-foreground">
              {t("alloggiati.intro")}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="alloggiati-user">{t("alloggiati.username")}</Label>
                <Input
                  id="alloggiati-user"
                  value={alloggiatiUser}
                  onChange={(e) => setAlloggiatiUser(e.target.value)}
                  placeholder={t("alloggiati.usernameHint")}
                  autoComplete="off"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="alloggiati-password">{t("alloggiati.password")}</Label>
                <Input
                  id="alloggiati-password"
                  type="password"
                  value={alloggiatiPassword}
                  onChange={(e) => setAlloggiatiPassword(e.target.value)}
                  placeholder={alloggiatiUser ? t("alloggiati.passwordKeep") : t("alloggiati.passwordHint")}
                  autoComplete="new-password"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="alloggiati-ws-key">{t("settings.alloggiati.wsKeyLabel")}</Label>
                <Input
                  id="alloggiati-ws-key"
                  value={alloggiatiWsKey}
                  onChange={(e) => setAlloggiatiWsKey(e.target.value)}
                  placeholder="—"
                />
                <p className="text-xs text-muted-foreground">{t("settings.alloggiati.wsKeyHint")}</p>
              </div>
            </div>

            {/* Always render the test button so hosts discover the feature
                even before they've typed anything. Disabled until user,
                password AND wsKey are all non-empty. */}
            <div className="flex items-center gap-3 flex-wrap">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={alloggiatiTestStatus === "testing" || !alloggiatiUser || !alloggiatiPassword || !alloggiatiWsKey}
                onClick={async () => {
                  setAlloggiatiTestStatus("testing");
                  setAlloggiatiTestError(null);
                  try {
                    const res = await fetch("/api/settings/alloggiati/test", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ wsUser: alloggiatiUser, wsPassword: alloggiatiPassword, wsKey: alloggiatiWsKey }),
                    });
                    if (res.ok) {
                      setAlloggiatiTestStatus("ok");
                    } else {
                      const json = await res.json().catch(() => ({}));
                      setAlloggiatiTestError((json as Record<string, unknown>).error as string || null);
                      setAlloggiatiTestStatus("fail");
                    }
                  } catch {
                    setAlloggiatiTestStatus("fail");
                  }
                }}
              >
                {alloggiatiTestStatus === "testing" ? (
                  <><Loader2 size={14} className="animate-spin mr-1.5" /> {t("alloggiati.testing")}</>
                ) : t("alloggiati.testConnection")}
              </Button>
              {alloggiatiTestStatus === "ok" && <span className="text-sm text-green-600 font-medium">✓ {t("alloggiati.connected")}</span>}
              {alloggiatiTestStatus === "fail" && (
                alloggiatiTestError
                  ? <span className="text-sm text-destructive font-medium">✗ {alloggiatiTestError}</span>
                  : <span className="text-sm text-destructive font-medium">✗ {t("alloggiati.invalid")}</span>
              )}
              {alloggiatiTestStatus === "idle" && (!alloggiatiUser || !alloggiatiPassword || !alloggiatiWsKey) && (
                <span className="text-xs text-muted-foreground">{t("alloggiati.testHint")}</span>
              )}
            </div>

            {/* Migration 098 — Questura registration mode (auto vs manual) */}
            <div className="space-y-3 border-t border-border pt-4">
              <Label>{t("alloggiati.modeTitle")}</Label>
              <RadioGroup
                value={complianceMode}
                onValueChange={(v) => setComplianceMode(v === "auto" ? "auto" : "manual")}
              >
                <div className="flex items-start gap-3">
                  <RadioGroupItem
                    value="auto"
                    id="compliance-auto"
                    disabled={!alloggiatiUser || !alloggiatiWsKey}
                    className="mt-1"
                  />
                  <div className="space-y-1">
                    <Label htmlFor="compliance-auto" className="font-medium">{t("alloggiati.modeAuto")}</Label>
                    <p className="text-xs text-muted-foreground">{t("alloggiati.modeAutoDesc")}</p>
                    {(!alloggiatiUser || !alloggiatiWsKey) && (
                      <p className="text-xs text-muted-foreground italic">{t("alloggiati.modeAutoHint")}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <RadioGroupItem value="manual" id="compliance-manual" className="mt-1" />
                  <div className="space-y-1">
                    <Label htmlFor="compliance-manual" className="font-medium">{t("alloggiati.modeManual")}</Label>
                    <p className="text-xs text-muted-foreground">{t("alloggiati.modeManualDesc")}</p>
                  </div>
                </div>
              </RadioGroup>
              <p className="text-xs text-muted-foreground">{t("alloggiati.modeDisclaimer")}</p>
            </div>

            {alloggiatiSubmittedAt && (
              <div className="text-sm text-muted-foreground">
                {t("alloggiati.lastSubmission")}: <span className="font-medium text-foreground">{new Date(alloggiatiSubmittedAt).toLocaleString()}</span>
                {alloggiatiRef && <> · Ref: <span className="font-mono text-xs">{alloggiatiRef}</span></>}
              </div>
            )}
          </CardContent>
          </details>
        </Card>
      </div>
      )} {/* end Alloggiati gate */}

      {/* ══════ MELDEWESEN (Switzerland) ══════ */}
      {country === "CH" && (
      <div className="scroll-mt-24">
        <Card>
          <details className="group" open>
            <summary className="flex items-center gap-3 px-5 py-4 relative cursor-pointer lg:cursor-default list-none [&::-webkit-details-marker]:hidden">
              <div className="h-9 w-9 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                <ShieldCheck size={18} className="text-blue-500" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground text-base">{t("meldewesen.title")}</h3>
                <p className="text-sm text-muted-foreground">{t("meldewesen.desc")}</p>
              </div>
              <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <CardContent className="px-5 pb-5 pt-2 space-y-4">
              <div className="space-y-2 max-w-sm">
                <Label>{t("meldewesen.canton")}</Label>
                <Select value={canton || "__none__"} onValueChange={(v) => setCanton(v === "__none__" ? "" : v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">—</SelectItem>
                    {SWISS_CANTONS.map((c) => (
                      <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="rounded-lg border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30 p-3 text-sm text-blue-800 dark:text-blue-200">
                {t("meldewesen.info")}
              </div>
            </CardContent>
          </details>
        </Card>
      </div>
      )} {/* end Meldewesen gate */}

      {/* ══════ GUEST EXPERIENCE ══════ */}
      <div ref={(el) => { sectionRefs.current.guest = el; }} className="scroll-mt-24">
        {/* Guest Guide */}
        <Card>
          <details className="group">
          <summary className="flex items-center gap-3 px-5 py-4 relative cursor-pointer lg:cursor-default list-none [&::-webkit-details-marker]:hidden">
            <div className="h-9 w-9 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
              <Users size={18} className="text-emerald-500" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground text-base">{t("property.sectionGuest")}</h3>
              <p className="text-sm text-muted-foreground">{t("home.setupGuideDesc")}</p>
            </div>
            <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>
          <CardContent className="px-5 pb-5 pt-2 space-y-6">
            <PreviewGuideButton />
            <div className="space-y-4">
              <h4 className="text-sm font-medium text-foreground">{t("property.guestGuide")}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="wifi-name">{t("property.wifiNetwork")}</Label>
                  <Input id="wifi-name" value={wifiName} onChange={(e) => setWifiName(e.target.value)} placeholder="CasaGalati-Guest" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="wifi-password">{t("property.wifiPassword")}</Label>
                  <Input id="wifi-password" value={wifiPassword} onChange={(e) => setWifiPassword(e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="host-phone">{t("property.hostPhone")}</Label>
                  <Input id="host-phone" type="tel" value={hostPhone} onChange={(e) => setHostPhone(e.target.value)} placeholder="+39 0577 123 456" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="emergency">{t("property.emergencyContact")}</Label>
                  <Input id="emergency" value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} placeholder="112" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="local-tips">{t("property.localTips")}</Label>
                <Textarea id="local-tips" rows={4} value={localTips} onChange={(e) => setLocalTips(e.target.value)} />
              </div>
            </div>

            <Separator />

            {/* AI FAQ */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-medium text-foreground">{t("property.aiFaq")}</h4>
                  <InfoPopover
                    title={t("property.faqHowToTitle")}
                    steps={[t("property.faqStep1"), t("property.faqStep2"), t("property.faqStep3"), t("property.faqStep4")]}
                    note={t("property.faqNote")}
                  />
                </div>
                <Badge variant="secondary" className="text-xs">{conciergeFaq.length} FAQ</Badge>
              </div>
              <p className="text-sm text-muted-foreground">{t("property.faqDesc")}</p>

              {conciergeFaq.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-border py-8 flex flex-col items-center gap-2 text-center">
                  <p className="text-sm text-muted-foreground">{t("property.faqDesc")}</p>
                  <Button variant="outline" size="sm" onClick={() => setConciergeFaq([{ q: "", a: "" }])}>
                    {t("property.addFaq")}
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {conciergeFaq.map((item, i) => (
                    <div key={i} className="rounded-xl border border-border overflow-hidden">
                      {/* Header with number + delete */}
                      <div className="flex items-center justify-between px-4 py-2 bg-muted/40 border-b border-border">
                        <span className="text-xs font-semibold text-muted-foreground">FAQ #{i + 1}</span>
                        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" onClick={() => setConciergeFaq(conciergeFaq.filter((_, j) => j !== i))} aria-label={t("common.delete")}>
                          <X />
                        </Button>
                      </div>
                      {/* Q&A fields */}
                      <div className="p-4 space-y-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-primary uppercase">Q</span>
                            <Label className="text-xs text-muted-foreground">{t("property.faqQuestionPlaceholder")}</Label>
                          </div>
                          <Input value={item.q} onChange={(e) => { const u = [...conciergeFaq]; u[i] = { ...u[i], q: e.target.value }; setConciergeFaq(u); }} />
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-emerald-500 uppercase">A</span>
                            <Label className="text-xs text-muted-foreground">{t("property.faqAnswerPlaceholder")}</Label>
                          </div>
                          <Textarea rows={2} value={item.a} onChange={(e) => { const u = [...conciergeFaq]; u[i] = { ...u[i], a: e.target.value }; setConciergeFaq(u); }} />
                        </div>
                      </div>
                    </div>
                  ))}

                  <Button variant="outline" size="sm" onClick={() => setConciergeFaq([...conciergeFaq, { q: "", a: "" }])}>
                    {t("property.addFaq")}
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
          </details>
        </Card>
      </div>

      {/* ══════ MARKETING ══════ */}
      <div ref={(el) => { sectionRefs.current.marketing = el; }} className="scroll-mt-24 space-y-4">
        {/* Google Business */}
        <Card>
          <details className="group">
          <summary className="flex items-center gap-3 px-5 py-4 relative cursor-pointer lg:cursor-default list-none [&::-webkit-details-marker]:hidden">
            <div className="h-9 w-9 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
              <Megaphone size={18} className="text-info-foreground" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground text-base">{t("property.sectionMarketing")}</h3>
              <p className="text-sm text-muted-foreground">{t("property.googleDesc")}</p>
            </div>
            <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>
          <CardContent className="px-5 pb-5 pt-2 space-y-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-medium text-foreground">{t("property.googleBusiness")}</h4>
                <InfoPopover
                  title={t("property.googleWhyTitle")}
                  steps={[t("property.googleWhyStep1"), t("property.googleWhyStep2"), t("property.googleWhyStep3"), t("property.googleWhyStep4")]}
                  note={t("property.googleWhyNote")}
                />
              </div>

              <div className="space-y-2">
                <Label>{t("property.bookingLink")}</Label>
                <div className="flex gap-2">
                  <Input readOnly value={property ? `https://bedly.io/book/${property.id}` : ""} className="font-mono" />
                  <Button variant="outline" size="icon" className="shrink-0" onClick={() => { navigator.clipboard.writeText(`https://bedly.io/book/${property?.id}`); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 2000); }} aria-label={t("common.copy")}>
                    {linkCopied ? <CheckIcon className="text-success-foreground" /> : <Copy />}
                  </Button>
                </div>
              </div>

              <div className="rounded-xl bg-muted/50 p-4 space-y-3">
                <p className="text-sm font-medium text-foreground">{t("property.googleHowTo")}</p>
                <ol className="space-y-1.5 text-sm text-muted-foreground list-decimal list-inside">
                  <li>{t("property.googleStep1")}</li>
                  <li>{t("property.googleStep2")}</li>
                  <li>{t("property.googleStep3")}</li>
                  <li>{t("property.googleStep4")}</li>
                  <li>{t("property.googleStep5")}</li>
                </ol>
              </div>

              <div className="space-y-2">
                <Label>{t("property.googleReviewLink")}</Label>
                <Input placeholder="https://g.page/r/XXXXX/review" value={googleReviewLink} onChange={(e) => setGoogleReviewLink(e.target.value)} />
                <p className="text-sm text-muted-foreground">{t("property.googleReviewDesc")}</p>
              </div>
            </div>

            <Separator />

            {/* Marketing consent */}
            <div className="space-y-4">
              <h4 className="text-sm font-medium text-foreground">{t("property.marketing")}</h4>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <Label>{t("property.marketingConsent")}</Label>
                  <p className="text-xs text-muted-foreground mt-1">{t("property.marketingDesc")}</p>
                </div>
                <Switch checked={marketingConsentEnabled} onCheckedChange={setMarketingConsentEnabled} />
              </div>
            </div>

            <Separator />

            {/* Optimization tips */}
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">{t("property.optimizationTips")}</p>
              <div className="space-y-1.5 text-sm text-muted-foreground">
                {[t("property.tip1"), t("property.tip2"), t("property.tip3"), t("property.tip4"), t("property.tip5")].map((tip, i) => (
                  <div key={i} className="flex items-start gap-2"><span className="text-primary shrink-0">{i + 1}.</span> {tip}</div>
                ))}
              </div>
            </div>
          </CardContent>
          </details>
        </Card>

      </div>

      {/* ══════ TAX ══════ */}
      {/* `space-y-4` keeps the Tax card and the BookingLinkSection card
           visually separated. Without it the two flush together — the
           parent `space-y-3` only spaces sibling section refs. */}
      <div ref={(el) => { sectionRefs.current.tax = el; }} className="scroll-mt-24 space-y-4">
        <Card>
          <details className="group">
          <summary className="flex items-center gap-3 px-5 py-4 relative cursor-pointer lg:cursor-default list-none [&::-webkit-details-marker]:hidden">
            <div className="h-9 w-9 rounded-lg bg-orange-500/10 flex items-center justify-center shrink-0">
              <Receipt size={18} className="text-orange-500" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground text-base">{t("property.taxVat")}</h3>
              <p className="text-sm text-muted-foreground">{t("property.vatDesc")}</p>
            </div>
            <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>
          <CardContent className="px-5 pb-5 pt-2 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="vat-rate">{t("property.vatRate")}</Label>
                <Input id="vat-rate" type="number" min="0" max="30" step="0.1" value={vatRate} onChange={(e) => setVatRate(e.target.value)} placeholder="10" />
                <p className="text-sm text-muted-foreground">{t("property.vatHint")}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vat-number">{t("property.vatNumber")} <span className="text-muted-foreground font-normal">({t("property.optional")})</span></Label>
                <Input id="vat-number" value={vatNumber} onChange={(e) => setVatNumber(e.target.value)} placeholder={country === "CH" ? "CHE-123.456.789 MWST" : "IT01234567890"} />
              </div>
            </div>
          </CardContent>
          </details>
        </Card>

        {/* ── Tourist tax (Kurtaxe / Tassa di soggiorno) ── */}
        <Card>
          <details className="group">
          <summary className="flex items-center gap-3 px-5 py-4 relative cursor-pointer lg:cursor-default list-none [&::-webkit-details-marker]:hidden">
            <div className="h-9 w-9 rounded-lg bg-orange-500/10 flex items-center justify-center shrink-0">
              <Receipt size={18} className="text-orange-500" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground text-base">{t("cityTax.title")}</h3>
              <p className="text-sm text-muted-foreground">{t("cityTax.desc")}</p>
            </div>
            <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>
          <CardContent className="px-5 pb-5 pt-2 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="city-tax-enabled">{t("cityTax.enable")}</Label>
              <Switch id="city-tax-enabled" checked={cityTaxEnabled} onCheckedChange={setCityTaxEnabled} />
            </div>
            {cityTaxEnabled && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="city-tax-adult-rate">{t("cityTax.adultRate")}</Label>
                    <Input id="city-tax-adult-rate" type="number" min="0" max="100" step="0.10" value={cityTaxAdultRate} onChange={(e) => setCityTaxAdultRate(e.target.value)} placeholder="0.00" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="city-tax-child-rate">{t("cityTax.childRate")}</Label>
                    <Input id="city-tax-child-rate" type="number" min="0" max="100" step="0.10" value={cityTaxChildRate} onChange={(e) => setCityTaxChildRate(e.target.value)} placeholder="0" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>{t("cityTax.collectLabel")}</Label>
                  <Select value={cityTaxCollect} onValueChange={(v) => setCityTaxCollect(v as "online" | "onsite")}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="online">{t("cityTax.collectOnline")}</SelectItem>
                      <SelectItem value="onsite">{t("cityTax.collectOnsite")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <p className="text-sm text-muted-foreground">{t("cityTax.hint")}</p>

                {/* Monthly report download (Task 9) */}
                <div className="border-t border-border pt-4 space-y-2">
                  <Label htmlFor="city-tax-report-month">{t("cityTax.reportMonth")}</Label>
                  <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                    <Input
                      id="city-tax-report-month"
                      type="month"
                      value={cityTaxReportMonth}
                      onChange={(e) => setCityTaxReportMonth(e.target.value)}
                      className="sm:w-48"
                    />
                    <Button variant="outline" asChild>
                      <a
                        href={`/api/manager/city-tax-report?month=${encodeURIComponent(cityTaxReportMonth)}&format=csv`}
                        download
                      >
                        {t("cityTax.downloadReport")}
                      </a>
                    </Button>
                  </div>
                  <p className="text-sm text-muted-foreground">{t("cityTax.reportHint")}</p>
                </div>
              </div>
            )}
          </CardContent>
          </details>
        </Card>

        {/* ── Booking link (host hub + per-property links) ── */}
        <BookingLinkSection />
      </div>

      {/* (PreviewGuideButton component — defined below) */}

      <StickySaveBar visible={isDirty} saving={saving} onSave={handleSave} />

    </div>
  );
}

// Preview-the-guide CTA, slot into the Guest Guide section. Calls the
// host-only API which mints a guide token for the most recent booking
// and opens the same /guide/<id>?token=... URL guests use, in a new
// tab. If the host has no bookings yet, the button is disabled with
// a hint pointing at the booking widget.
function PreviewGuideButton() {
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);
  const [hasBooking, setHasBooking] = useState<boolean | null>(null);

  // Probe once on mount — quick HEAD-style check so the button reflects
  // reality without forcing a click. The endpoint returns 404 when no
  // bookings exist; we treat that as "feature unavailable yet".
  useEffect(() => {
    fetch("/api/host/guide-preview")
      .then((r) => setHasBooking(r.ok))
      .catch(() => setHasBooking(false));
  }, []);

  const open = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/host/guide-preview");
      if (!res.ok) {
        toast.error(t("property.previewGuide.noBookings"));
        return;
      }
      const data = (await res.json()) as { url?: string };
      if (data.url) window.open(data.url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error(t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="bg-primary/5 border-primary/20 shadow-none">
      <CardContent className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-medium text-foreground">{t("property.previewGuide.title")}</h4>
          <p className="text-sm text-muted-foreground mt-0.5">
            {hasBooking === false
              ? t("property.previewGuide.noBookings")
              : t("property.previewGuide.description")}
          </p>
        </div>
        <Button
          variant="outline"
          onClick={open}
          disabled={loading || hasBooking === false}
        >
          <ExternalLink /> {t("property.previewGuide.button")}
        </Button>
      </CardContent>
    </Card>
  );
}

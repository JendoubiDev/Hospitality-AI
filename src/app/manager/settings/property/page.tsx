"use client";

import { useState, useEffect, useMemo } from "react";
import { useI18n } from "@/lib/i18n/context";
import { Card, CardContent } from "@/components/ui/card";
import { InfoPopover } from "@/components/manager/InfoPopover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AlertCircle, Upload, X, ExternalLink, Copy, Check as CheckIcon } from "lucide-react";
import { ReviewResponseTool } from "@/components/manager/ReviewResponseTool";
import { toast } from "sonner";

type PropertyData = {
  id: string;
  name: string;
  address: string | null;
  description: string | null;
  settings: {
    checkInTime?: string;
    checkOutTime?: string;
    houseRules?: string;
    [key: string]: unknown;
  };
};

export default function PropertySettingsPage() {
  const { t } = useI18n();
  const [property, setProperty] = useState<PropertyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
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
  const [marketingConsentEnabled, setMarketingConsentEnabled] = useState(false);
  const [cancellationPolicy, setCancellationPolicy] = useState("flexible-48h");
  const [conciergeFaq, setConciergeFaq] = useState<Array<{ q: string; a: string }>>([]);
  const [googleReviewLink, setGoogleReviewLink] = useState("");
  const [linkCopied, setLinkCopied] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState("");

  useEffect(() => {
    fetch("/api/property")
      .then((r) => r.json())
      .then((data) => {
        if (data && !data.error) {
          setProperty(data);
          setName(data.name || "");
          setAddress(data.address || "");
          setDescription(data.description || "");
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
          setMarketingConsentEnabled(data.settings?.marketing_consent_enabled === true);
          setCancellationPolicy(data.settings?.cancellation_policy || "flexible-48h");
          setConciergeFaq(Array.isArray(data.settings?.concierge_faq) ? data.settings.concierge_faq : []);
          setGoogleReviewLink(data.settings?.google_review_link || "");
          // Save initial snapshot for dirty detection
          setSavedSnapshot( JSON.stringify({
            name: data.name || "", address: data.address || "", description: data.description || "",
            checkInTime: data.settings?.checkInTime || "15:00", checkOutTime: data.settings?.checkOutTime || "11:00",
            houseRules: data.settings?.houseRules || "", logoUrl: data.settings?.logoUrl || "",
            brandColor: data.settings?.brandColor || "#e00016", tagline: data.settings?.tagline || "",
            wifiName: data.settings?.wifiName || "", wifiPassword: data.settings?.wifiPassword || "",
            localTips: data.settings?.localTips || "", hostPhone: data.settings?.hostPhone || "",
            emergencyContact: data.settings?.emergencyContact || "", vatRate: data.settings?.vatRate?.toString() || "0",
            vatNumber: data.settings?.vatNumber || "", marketingConsentEnabled: data.settings?.marketing_consent_enabled === true,
            cancellationPolicy: data.settings?.cancellation_policy || "flexible-48h",
            conciergeFaq: JSON.stringify(Array.isArray(data.settings?.concierge_faq) ? data.settings.concierge_faq : []),
            googleReviewLink: data.settings?.google_review_link || "",
          }));
        }
      })
      .catch(() => setError("Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  const currentSnapshot = useMemo(() => JSON.stringify({
    name, address, description, checkInTime, checkOutTime, houseRules, logoUrl,
    brandColor, tagline, wifiName, wifiPassword, localTips, hostPhone,
    emergencyContact, vatRate, vatNumber, marketingConsentEnabled,
    cancellationPolicy, conciergeFaq: JSON.stringify(conciergeFaq), googleReviewLink,
  }), [name, address, description, checkInTime, checkOutTime, houseRules, logoUrl,
    brandColor, tagline, wifiName, wifiPassword, localTips, hostPhone,
    emergencyContact, vatRate, vatNumber, marketingConsentEnabled,
    cancellationPolicy, conciergeFaq, googleReviewLink]);
  const isDirty = savedSnapshot !== "" && currentSnapshot !== savedSnapshot;

  const handleSave = async () => {
    if (!property) return;
    setSaving(true);
    await fetch("/api/property", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name, address, description,
        settings: { ...property.settings, checkInTime, checkOutTime, houseRules, logoUrl, brandColor, tagline, wifiName, wifiPassword, localTips, hostPhone, emergencyContact, vatRate: Number(vatRate), vatNumber, marketing_consent_enabled: marketingConsentEnabled, cancellation_policy: cancellationPolicy, concierge_faq: conciergeFaq, google_review_link: googleReviewLink },
      }),
    });
    setSavedSnapshot(currentSnapshot);
    setSaving(false);
    toast.success(t("toast.settingsSaved"));
  };

  if (loading) {
    return (
      <div className="space-y-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-5 space-y-4">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t("alert.error")}</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── General Info ── */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground">{t("property.generalInfo")}</h3>
          <div className="space-y-2">
            <Label htmlFor="prop-name">{t("property.name")}</Label>
            <Input id="prop-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="prop-address">{t("property.address")}</Label>
            <Input id="prop-address" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="prop-description">{t("property.description")}</Label>
            <Textarea id="prop-description" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {/* ── Branding ── */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground">{t("property.branding")}</h3>
          <div className="space-y-2">
            <Label>{t("property.logo")}</Label>
            <div className="flex items-center gap-4">
              {logoUrl ? (
                <div className="relative">
                  <img src={logoUrl} alt="Logo" className="h-16 w-16 rounded-xl object-cover border border-border" />
                  <button
                    onClick={() => setLogoUrl("")}
                    className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center"
                    aria-label={t("common.delete")}
                  >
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
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml,image/webp"
                    className="sr-only"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 5 * 1024 * 1024) {
                        toast.error(t("property.fileTooLarge"));
                        return;
                      }
                      setUploadingLogo(true);
                      try {
                        const formData = new FormData();
                        formData.append("file", file);
                        formData.append("roomId", "branding");
                        const res = await fetch("/api/upload", { method: "POST", body: formData });
                        const data = await res.json();
                        if (data.url) {
                          setLogoUrl(data.url);
                          toast.success(t("property.logoUploaded"));
                        } else {
                          toast.error(t("property.uploadFailed"));
                        }
                      } catch {
                        toast.error(t("property.uploadFailed"));
                      }
                      setUploadingLogo(false);
                      e.target.value = "";
                    }}
                  />
                </label>
                <p className="text-xs text-muted-foreground mt-1">{t("property.logoFormats")}</p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="brand-color">{t("property.brandColor")}</Label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  id="brand-color"
                  value={brandColor}
                  onChange={(e) => setBrandColor(e.target.value)}
                  className="h-10 w-10 rounded-lg border border-input cursor-pointer"
                />
                <Input value={brandColor} onChange={(e) => setBrandColor(e.target.value)} className="flex-1 font-mono" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tagline">{t("property.tagline")}</Label>
              <Input id="tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Boutique Rooms · Toscana" />
            </div>
          </div>
          {/* Preview */}
          <div className="mt-4 rounded-xl border border-border p-4 bg-muted/30">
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
      </Card>

      {/* ── Check-in/out ── */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground">{t("property.checkInOut")}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="checkin-time">{t("property.checkInTime")}</Label>
              <Input id="checkin-time" type="time" value={checkInTime} onChange={(e) => setCheckInTime(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="checkout-time">{t("property.checkOutTime")}</Label>
              <Input id="checkout-time" type="time" value={checkOutTime} onChange={(e) => setCheckOutTime(e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Tax / VAT ── */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground">{t("property.taxVat")}</h3>
          <p className="text-sm text-muted-foreground">{t("property.vatDesc")}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="vat-rate">{t("property.vatRate")}</Label>
              <Input id="vat-rate" type="number" min="0" max="30" step="0.1" value={vatRate} onChange={(e) => setVatRate(e.target.value)} placeholder="10" />
              <p className="text-xs text-muted-foreground">{t("property.vatHint")}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="vat-number">{t("property.vatNumber")} <span className="text-muted-foreground font-normal">({t("property.optional")})</span></Label>
              <Input id="vat-number" value={vatNumber} onChange={(e) => setVatNumber(e.target.value)} placeholder="IT01234567890" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── House Rules ── */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground">{t("property.houseRules")}</h3>
          <div className="space-y-2">
            <Label htmlFor="house-rules">{t("property.rulesLabel")}</Label>
            <Textarea id="house-rules" rows={6} value={houseRules} onChange={(e) => setHouseRules(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {/* ── Cancellation Policy ── */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-foreground">{t("property.cancellation")}</h3>
            <InfoPopover
              title={t("property.cancellationHowTo")}
              steps={[t("property.cancellationStep1"), t("property.cancellationStep2"), t("property.cancellationStep3"), t("property.cancellationStep4")]}
              note={t("property.cancellationNote")}
            />
          </div>
          <div className="space-y-2">
            <Label>{t("property.policyLabel")}</Label>
            <Select value={cancellationPolicy} onValueChange={setCancellationPolicy}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="flexible-48h">{t("property.flexible48h")}</SelectItem>
                <SelectItem value="flexible-7d">{t("property.flexible7d")}</SelectItem>
                <SelectItem value="non-refundable">{t("property.nonRefundable")}</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{t("property.cancellationHint")}</p>
          </div>
        </CardContent>
      </Card>

      {/* ── Marketing ── */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground">{t("property.marketing")}</h3>
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label>{t("property.marketingConsent")}</Label>
              <p className="text-xs text-muted-foreground mt-1">{t("property.marketingDesc")}</p>
            </div>
            <Switch
              checked={marketingConsentEnabled}
              onCheckedChange={setMarketingConsentEnabled}
            />
          </div>
        </CardContent>
      </Card>

      {/* ── Guest Guide ── */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground">{t("property.guestGuide")}</h3>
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
            <Textarea id="local-tips" rows={5} value={localTips} onChange={(e) => setLocalTips(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {/* ── Google Business Profile ── */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ExternalLink size={18} className="text-primary" />
            <h3 className="font-semibold text-foreground">{t("property.googleBusiness")}</h3>
            <InfoPopover
              title={t("property.googleWhyTitle")}
              steps={[t("property.googleWhyStep1"), t("property.googleWhyStep2"), t("property.googleWhyStep3"), t("property.googleWhyStep4")]}
              note={t("property.googleWhyNote")}
            />
          </div>
          <p className="text-xs text-muted-foreground">{t("property.googleDesc")}</p>

          {/* Booking link */}
          <div className="space-y-2">
            <Label>{t("property.bookingLink")}</Label>
            <div className="flex gap-2">
              <Input
                readOnly
                value={property ? `https://bedly.io/book/${property.id}` : ""}
                className="font-mono text-xs"
              />
              <Button
                variant="outline"
                size="icon"
                className="shrink-0"
                onClick={() => {
                  navigator.clipboard.writeText(`https://bedly.io/book/${property?.id}`);
                  setLinkCopied(true);
                  setTimeout(() => setLinkCopied(false), 2000);
                }}
              >
                {linkCopied ? <CheckIcon size={14} className="text-green-500" /> : <Copy size={14} />}
              </Button>
            </div>
          </div>

          {/* Setup guide */}
          <div className="rounded-xl bg-muted/50 p-4 space-y-3">
            <p className="text-sm font-medium text-foreground">{t("property.googleHowTo")}</p>
            <ol className="space-y-2 text-sm text-muted-foreground list-decimal list-inside">
              <li>{t("property.googleStep1")}</li>
              <li>{t("property.googleStep2")}</li>
              <li>{t("property.googleStep3")}</li>
              <li>{t("property.googleStep4")}</li>
              <li>{t("property.googleStep5")}</li>
            </ol>
          </div>

          {/* Google review link */}
          <div className="space-y-2">
            <Label>{t("property.googleReviewLink")}</Label>
            <Input
              placeholder="https://g.page/r/XXXXX/review"
              value={googleReviewLink}
              onChange={(e) => setGoogleReviewLink(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">{t("property.googleReviewDesc")}</p>
          </div>

          {/* Optimization tips */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">{t("property.optimizationTips")}</p>
            <div className="space-y-1.5 text-sm text-muted-foreground">
              {[t("property.tip1"), t("property.tip2"), t("property.tip3"), t("property.tip4"), t("property.tip5")].map((tip, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="text-primary shrink-0">{i + 1}.</span> {tip}
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── AI Review Response ── */}
      <ReviewResponseTool />

      {/* ── AI Concierge FAQ ── */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-foreground">{t("property.aiFaq")}</h3>
            <InfoPopover
              title={t("property.faqHowToTitle")}
              steps={[t("property.faqStep1"), t("property.faqStep2"), t("property.faqStep3"), t("property.faqStep4")]}
              note={t("property.faqNote")}
            />
          </div>
          <p className="text-xs text-muted-foreground">{t("property.faqDesc")}</p>

          {conciergeFaq.map((item, i) => (
            <div key={i} className="space-y-2 p-3 rounded-lg border border-border bg-muted/30">
              <div className="flex items-start gap-2">
                <div className="flex-1 space-y-2">
                  <Input
                    placeholder={t("property.faqQuestionPlaceholder")}
                    value={item.q}
                    onChange={(e) => {
                      const updated = [...conciergeFaq];
                      updated[i] = { ...updated[i], q: e.target.value };
                      setConciergeFaq(updated);
                    }}
                  />
                  <Textarea
                    placeholder={t("property.faqAnswerPlaceholder")}
                    rows={2}
                    value={item.a}
                    onChange={(e) => {
                      const updated = [...conciergeFaq];
                      updated[i] = { ...updated[i], a: e.target.value };
                      setConciergeFaq(updated);
                    }}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 text-destructive"
                  onClick={() => setConciergeFaq(conciergeFaq.filter((_, j) => j !== i))}
                  aria-label={t("common.delete")}
                >
                  <X size={14} />
                </Button>
              </div>
            </div>
          ))}

          <Button
            variant="outline"
            size="sm"
            onClick={() => setConciergeFaq([...conciergeFaq, { q: "", a: "" }])}
          >
            {t("property.addFaq")}
          </Button>
        </CardContent>
      </Card>

      {/* ── Sticky Save ── */}
      {isDirty && (
        <div className="sticky bottom-4 z-10">
          <Card className="shadow-lg border-primary/20 bg-background">
            <CardContent className="p-3 flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">{t("property.unsavedChanges")}</p>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? "..." : t("settings.save")}
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

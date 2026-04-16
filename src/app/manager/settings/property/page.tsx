"use client";

import { useState, useEffect } from "react";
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
        }
      })
      .catch(() => setError("Failed to load"))
      .finally(() => setLoading(false));
  }, []);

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
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground mb-3">{t("property.generalInfo")}</h3>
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

      {/* Branding */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground mb-3">{t("property.branding")}</h3>
          <div className="space-y-2">
            <Label>{t("property.logo")}</Label>
            <div className="flex items-center gap-4">
              {logoUrl ? (
                <div className="relative">
                  <img src={logoUrl} alt="Logo" className="h-16 w-16 rounded-xl object-cover border border-border" />
                  <button
                    onClick={() => setLogoUrl("")}
                    className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center"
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
                        toast.error("File too large (max 5MB)");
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
                          toast.success("Logo uploaded");
                        } else {
                          toast.error("Upload failed");
                        }
                      } catch {
                        toast.error("Upload failed");
                      }
                      setUploadingLogo(false);
                      e.target.value = "";
                    }}
                  />
                </label>
                <p className="text-xs text-muted-foreground mt-1">PNG, JPG, SVG or WebP (max 5MB)</p>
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
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Preview</p>
            <div className="flex items-center gap-3">
              {logoUrl ? (
                <img src={logoUrl} alt="Logo" className="h-10 w-10 rounded-lg object-cover" />
              ) : (
                <div className="h-10 w-10 rounded-lg flex items-center justify-center text-sm font-bold text-white" style={{ backgroundColor: brandColor }}>
                  {name ? name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase() : "CG"}
                </div>
              )}
              <div>
                <div className="font-bold text-foreground">{name || "Property Name"}</div>
                <div className="text-xs text-muted-foreground">{tagline || "Your tagline here"}</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground mb-3">{t("property.checkInOut")}</h3>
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

      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground mb-3">{t("property.taxVat")}</h3>
          <p className="text-sm text-muted-foreground">Prices shown to guests are inclusive of VAT. The VAT breakdown will appear on receipts and confirmation emails.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="vat-rate">{t("property.vatRate")}</Label>
              <Input id="vat-rate" type="number" min="0" max="30" step="0.1" value={vatRate} onChange={(e) => setVatRate(e.target.value)} placeholder="10" />
              <p className="text-xs text-muted-foreground">Italy: 10% · Switzerland: 3.8% · 0 if exempt</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="vat-number">{t("property.vatNumber")} <span className="text-muted-foreground font-normal">({t("property.optional")})</span></Label>
              <Input id="vat-number" value={vatNumber} onChange={(e) => setVatNumber(e.target.value)} placeholder="IT01234567890" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground mb-3">{t("property.houseRules")}</h3>
          <div className="space-y-2">
            <Label htmlFor="house-rules">{t("property.rulesLabel")}</Label>
            <Textarea id="house-rules" rows={6} placeholder={"No smoking indoors\nQuiet hours: 22:00 - 08:00\n..."} value={houseRules} onChange={(e) => setHouseRules(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {/* Cancellation Policy */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2 mb-3">
            <h3 className="font-semibold text-foreground">Cancellation Policy</h3>
            <InfoPopover
              title="How cancellation works"
              steps={[
                "Set the free cancellation window (e.g. 48 hours before check-in)",
                "Guests can self-cancel via a link in their confirmation email",
                "If within the free window, Stripe refunds automatically",
                "After the window, no refund is issued",
              ]}
              note="The policy is shown to guests during booking."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cancellation-policy">Policy</Label>
            <select
              id="cancellation-policy"
              value={cancellationPolicy}
              onChange={(e) => setCancellationPolicy(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="flexible-48h">Free cancellation up to 48 hours before check-in</option>
              <option value="flexible-7d">Free cancellation up to 7 days before check-in</option>
              <option value="non-refundable">Non-refundable</option>
            </select>
            <p className="text-xs text-muted-foreground">
              This policy is shown to guests in the booking widget and determines automatic refund eligibility.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Marketing */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground mb-3">{t("property.marketing")}</h3>
          <div className="flex items-center justify-between">
            <div>
              <Label>Collect marketing consent from guests</Label>
              <p className="text-xs text-muted-foreground mt-1">
                When enabled, guests see an optional checkbox during booking to receive offers and news from your property.
              </p>
            </div>
            <Switch
              checked={marketingConsentEnabled}
              onCheckedChange={setMarketingConsentEnabled}
            />
          </div>
        </CardContent>
      </Card>

      {/* Guest Guide */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground mb-3">{t("property.guestGuide")}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="wifi-name">Wi-Fi Network</Label>
              <Input id="wifi-name" value={wifiName} onChange={(e) => setWifiName(e.target.value)} placeholder="CasaGalati-Guest" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="wifi-password">Wi-Fi Password</Label>
              <Input id="wifi-password" value={wifiPassword} onChange={(e) => setWifiPassword(e.target.value)} placeholder="welcome2024" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="host-phone">Host Phone</Label>
              <Input id="host-phone" type="tel" value={hostPhone} onChange={(e) => setHostPhone(e.target.value)} placeholder="+39 0577 123 456" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emergency">Emergency Contact</Label>
              <Input id="emergency" value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} placeholder="112 (EU emergency)" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="local-tips">Local Tips (one per line)</Label>
            <Textarea id="local-tips" rows={5} placeholder={"Trattoria da Mario — best pasta in town, 5 min walk\nMercato Centrale — fresh produce every morning\nBus stop 200m — line 7 to city center"} value={localTips} onChange={(e) => setLocalTips(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {/* Google Business Profile */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ExternalLink size={18} className="text-primary" />
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-foreground">Google Business Profile</h3>
              <InfoPopover
                title="Why connect Google Business?"
                steps={[
                  "Guests searching on Google Maps can find your property",
                  "Add your Bedly booking link so they book directly (no OTA fees)",
                  "Responding to reviews improves your ranking",
                  "Use the AI response tool to reply in seconds",
                ]}
                note="Search your property on Google Maps → Click 'Write a review' → Copy the URL for the review link field."
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Add your Bedly booking link to your Google Business profile so guests can book directly from Google Maps.
          </p>

          {/* Booking link */}
          <div className="space-y-2">
            <Label>Your booking link</Label>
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
            <p className="text-sm font-medium text-foreground">How to add it to Google:</p>
            <ol className="space-y-2 text-sm text-muted-foreground list-decimal list-inside">
              <li>Go to <a href="https://business.google.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">business.google.com</a> and sign in</li>
              <li>Select your property</li>
              <li>Click <strong className="text-foreground">Edit profile</strong> &rarr; <strong className="text-foreground">Contact</strong></li>
              <li>In the <strong className="text-foreground">Website</strong> field, paste your Bedly booking link</li>
              <li>Click <strong className="text-foreground">Save</strong></li>
            </ol>
          </div>

          {/* Google review link */}
          <div className="space-y-2">
            <Label>Google review link (optional)</Label>
            <Input
              placeholder="https://g.page/r/XXXXX/review"
              value={googleReviewLink}
              onChange={(e) => setGoogleReviewLink(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              When a guest leaves a positive review on Bedly, we&apos;ll suggest they also review you on Google.
              Find your link: search your property on Google Maps &rarr; click &ldquo;Write a review&rdquo; &rarr; copy the URL.
            </p>
          </div>

          {/* Optimization checklist */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">Profile optimization tips:</p>
            <div className="space-y-1.5 text-sm text-muted-foreground">
              <div className="flex items-start gap-2"><span className="text-primary shrink-0">1.</span> Add at least 10 photos (rooms, exterior, breakfast, local area)</div>
              <div className="flex items-start gap-2"><span className="text-primary shrink-0">2.</span> Mention &ldquo;direct booking&rdquo; and &ldquo;no commission&rdquo; in your description</div>
              <div className="flex items-start gap-2"><span className="text-primary shrink-0">3.</span> Keep check-in/check-out hours listed and accurate</div>
              <div className="flex items-start gap-2"><span className="text-primary shrink-0">4.</span> Respond to every review within 48 hours</div>
              <div className="flex items-start gap-2"><span className="text-primary shrink-0">5.</span> Use the AI Review Response tool below to write replies quickly</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* AI Review Response */}
      <ReviewResponseTool />

      {/* AI Concierge Knowledge Base */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2 mb-3">
            <h3 className="font-semibold text-foreground">{t("property.aiFaq")}</h3>
            <InfoPopover
              title="How the AI Concierge uses FAQ"
              steps={[
                "Add common questions guests ask (Wi-Fi, breakfast, parking...)",
                "The AI reads these and answers guests accurately",
                "Write answers with specifics: prices, times, distances",
                "Update seasonally (e.g. pool hours in summer)",
              ]}
              note="The more FAQ you add, the fewer questions reach you directly."
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Add frequently asked questions and answers. The AI concierge will use these to respond to guests accurately.
          </p>

          {conciergeFaq.map((item, i) => (
            <div key={i} className="space-y-2 p-3 rounded-lg border border-border bg-muted/30">
              <div className="flex items-start gap-2">
                <div className="flex-1 space-y-2">
                  <Input
                    placeholder="Question (e.g. Is breakfast included?)"
                    value={item.q}
                    onChange={(e) => {
                      const updated = [...conciergeFaq];
                      updated[i] = { ...updated[i], q: e.target.value };
                      setConciergeFaq(updated);
                    }}
                  />
                  <Textarea
                    placeholder="Answer"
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
            + Add FAQ
          </Button>
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? "..." : t("settings.save")}
        </Button>
      </div>
    </div>
  );
}

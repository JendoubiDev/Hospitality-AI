"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Settings, Check } from "lucide-react";
import { cn } from "@/lib/utils";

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

export default function SettingsPage() {
  const [property, setProperty] = useState<PropertyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [checkInTime, setCheckInTime] = useState("15:00");
  const [checkOutTime, setCheckOutTime] = useState("11:00");
  const [houseRules, setHouseRules] = useState("");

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
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    if (!property) return;
    setSaving(true);
    setSaved(false);

    await fetch("/api/property", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        address,
        description,
        settings: {
          ...property.settings,
          checkInTime,
          checkOutTime,
          houseRules,
        },
      }),
    });

    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  if (loading) {
    return (
      <div className="p-4 lg:p-0">
        <div className="text-center text-muted-foreground py-12 text-base">
          Loading...
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-0 space-y-6">
      <div className="flex items-center gap-2">
        <Settings size={20} className="text-primary" />
        <h2 className="text-lg font-semibold text-foreground">
          Property Settings
        </h2>
      </div>

      {/* Property Info */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground">General Information</h3>

          <div className="space-y-2">
            <Label htmlFor="prop-name">Property Name</Label>
            <Input
              id="prop-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="prop-address">Address</Label>
            <Input
              id="prop-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="prop-description">Description</Label>
            <Textarea
              id="prop-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Check-in / Check-out */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground">Check-in &amp; Check-out</h3>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="checkin-time">Check-in Time</Label>
              <Input
                id="checkin-time"
                type="time"
                value={checkInTime}
                onChange={(e) => setCheckInTime(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="checkout-time">Check-out Time</Label>
              <Input
                id="checkout-time"
                type="time"
                value={checkOutTime}
                onChange={(e) => setCheckOutTime(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* House Rules */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground">House Rules</h3>

          <div className="space-y-2">
            <Label htmlFor="house-rules">Rules (one per line)</Label>
            <Textarea
              id="house-rules"
              rows={6}
              placeholder="No smoking indoors&#10;Quiet hours: 22:00 - 08:00&#10;..."
              value={houseRules}
              onChange={(e) => setHouseRules(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Save */}
      <div className="flex items-center gap-3">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? "Saving..." : "Save Changes"}
        </Button>
        {saved && (
          <Badge
            variant="secondary"
            className={cn(
              "text-sm gap-1 text-green-700 bg-green-100"
            )}
          >
            <Check size={14} /> Saved successfully
          </Badge>
        )}
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect } from "react";
import { useBookingStore } from "@/components/booking-widget/store";
import BookingWidget from "@/components/booking-widget/BookingWidget";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import ConciergeChat from "@/components/concierge/ConciergeChat";
import {
  MapPin,
  Star,
  Wifi,
  Wind,
  UtensilsCrossed,
  Car,
  TreePine,
  Phone,
  Mail,
  Globe,
  ChevronDown,
  CalendarCheck,
  Clock,
  Shield,
} from "lucide-react";

const HERO_IMAGE = "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200&q=80&auto=format&fit=crop";
const MAP_IMAGE = "https://images.unsplash.com/photo-1523531294919-4bcd7c65e216?w=800&q=80&auto=format&fit=crop";

type RoomData = {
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
};

const REVIEWS = [
  { name: "Maria R.", country: "Italy", rating: 5, text: "Absolutely magical stay! The olive grove views from our balcony were breathtaking. Can't wait to come back.", date: "2 weeks ago" },
  { name: "Hans W.", country: "Germany", rating: 5, text: "Perfect location, spotless rooms, and the breakfast was incredible. Best B&B in Tuscany.", date: "1 month ago" },
  { name: "Sophie M.", country: "France", rating: 5, text: "Travelled with kids and the Rosemary Loft was perfect. Kitchenette was a lifesaver. Highly recommend!", date: "2 months ago" },
];

const FEATURES = [
  { icon: Wifi, label: "Free Wi-Fi" },
  { icon: Wind, label: "Air Conditioning" },
  { icon: UtensilsCrossed, label: "Breakfast Available" },
  { icon: Car, label: "Free Parking" },
  { icon: TreePine, label: "Garden" },
  { icon: Shield, label: "Self Check-in" },
];

export default function Home() {
  const open = useBookingStore((s) => s.open);
  const [rooms, setRooms] = useState<RoomData[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);

  useEffect(() => {
    fetch("/api/rooms")
      .then((r) => r.json())
      .then((data) => setRooms(Array.isArray(data) ? data : []))
      .catch(() => {})
      .finally(() => setLoadingRooms(false));
  }, []);

  const lowestPrice = rooms.length > 0 ? Math.min(...rooms.map((r) => r.price)) : 72;

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-accent/10" />
        <div className="relative mx-auto max-w-5xl px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          {/* Nav */}
          <nav className="flex items-center justify-between mb-16">
            <div>
              <h1 className="text-xl font-bold text-foreground tracking-tight">Casa Galati</h1>
              <p className="text-xs text-muted-foreground">Boutique Rooms · Toscana</p>
            </div>
            <Button onClick={open} size="sm">
              Book Now
            </Button>
          </nav>

          {/* Hero content */}
          <div className="text-center max-w-2xl mx-auto space-y-6">
            <Badge variant="secondary" className="text-sm">
              <Star size={12} className="mr-1 text-yellow-500" /> 4.9 rating · 47 reviews
            </Badge>

            <h2 className="text-4xl lg:text-5xl font-extrabold text-foreground tracking-tight leading-tight">
              Your peaceful escape in the heart of Tuscany
            </h2>

            <p className="text-lg text-muted-foreground leading-relaxed">
              A charming boutique guesthouse nestled in the Tuscan hills, offering
              personalized hospitality and stunning olive grove views. Book in 90 seconds.
            </p>

            <div className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
              <MapPin size={16} className="text-primary" />
              Via delle Rose 15, Toscana, Italy
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4">
              <Button onClick={open} size="lg" className="w-full sm:w-auto px-8">
                <CalendarCheck size={18} />
                Check Availability
              </Button>
              <Button variant="outline" size="lg" className="w-full sm:w-auto px-8" onClick={() => document.getElementById("rooms")?.scrollIntoView({ behavior: "smooth" })}>
                View Rooms
                <ChevronDown size={18} />
              </Button>
            </div>

            {/* Trust signals */}
            <div className="flex items-center justify-center gap-6 pt-6 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <Clock size={14} />
                <span>Book in 90 sec</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Shield size={14} />
                <span>No account needed</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CalendarCheck size={14} />
                <span>Instant confirmation</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Property image */}
      <section className="mx-auto max-w-5xl px-6 -mt-4">
        <div className="rounded-2xl overflow-hidden h-48 lg:h-80">
          <img
            src={HERO_IMAGE}
            alt="Casa Galati — Boutique Rooms in Tuscany"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-5xl px-6 py-12 lg:py-16">
        <div className="grid grid-cols-3 lg:grid-cols-6 gap-4">
          {FEATURES.map((f) => (
            <div key={f.label} className="flex flex-col items-center gap-2 text-center">
              <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <f.icon size={18} className="text-primary" />
              </div>
              <span className="text-xs font-medium text-muted-foreground">{f.label}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-6">
        <Separator />
      </div>

      {/* Rooms */}
      <section id="rooms" className="mx-auto max-w-5xl px-6 py-12 lg:py-16 scroll-mt-8">
        <div className="text-center mb-10">
          <h3 className="text-2xl lg:text-3xl font-bold text-foreground tracking-tight">Our Rooms</h3>
          <p className="text-muted-foreground mt-2">From €{lowestPrice}/night · All rooms include breakfast option</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {loadingRooms ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="overflow-hidden">
                <Skeleton className="h-40 w-full" />
                <CardContent className="p-5 space-y-3">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-10 w-full" />
                </CardContent>
              </Card>
            ))
          ) : (
            rooms.map((room) => (
              <Card key={room.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                <div className="h-40 overflow-hidden">
                  {room.photos?.[0] ? (
                    <img
                      src={room.photos[0]}
                      alt={room.name}
                      className="w-full h-full object-cover transition-transform hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full bg-muted flex items-center justify-center text-4xl">
                      {room.emoji || "🏠"}
                    </div>
                  )}
                </div>
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-bold text-foreground">{room.name}</h4>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="secondary">{room.type}</Badge>
                        <span className="text-xs text-muted-foreground">{room.size_sqm}m² · Max {room.max_guests}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xl font-bold text-foreground">€{room.price}</span>
                      <span className="text-xs text-muted-foreground block">/night</span>
                    </div>
                  </div>

                  {room.description && (
                    <p className="text-sm text-muted-foreground">{room.description}</p>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {room.amenities.map((a) => (
                      <Badge key={a} variant="secondary" className="text-sm">{a}</Badge>
                    ))}
                  </div>

                  <Button onClick={open} className="w-full mt-2">
                    Book this room
                  </Button>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-6">
        <Separator />
      </div>

      {/* Reviews */}
      <section className="mx-auto max-w-5xl px-6 py-12 lg:py-16">
        <div className="text-center mb-10">
          <h3 className="text-2xl lg:text-3xl font-bold text-foreground tracking-tight">What guests say</h3>
          <div className="flex items-center justify-center gap-1 mt-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <Star key={i} size={18} className="text-yellow-500 fill-yellow-500" />
            ))}
            <span className="text-sm text-muted-foreground ml-2">4.9 average · 47 reviews</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {REVIEWS.map((r) => (
            <Card key={r.name}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} size={14} className={i <= r.rating ? "text-yellow-500 fill-yellow-500" : "text-border"} />
                  ))}
                </div>
                <p className="text-sm text-foreground leading-relaxed">&ldquo;{r.text}&rdquo;</p>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="font-medium">{r.name} · {r.country}</span>
                  <span>{r.date}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-6">
        <Separator />
      </div>

      {/* Location & Contact */}
      <section className="mx-auto max-w-5xl px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Location image */}
          <Card className="overflow-hidden">
            <div className="h-64 relative">
              <img
                src={MAP_IMAGE}
                alt="Tuscany landscape"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                <div className="text-center space-y-2">
                  <MapPin size={32} className="mx-auto text-white" />
                  <p className="font-semibold text-white">Via delle Rose 15</p>
                  <p className="text-sm text-white/80">Toscana, Italy</p>
                </div>
              </div>
            </div>
          </Card>

          {/* Contact */}
          <div className="space-y-6">
            <h3 className="text-2xl font-bold text-foreground tracking-tight">Get in touch</h3>
            <p className="text-muted-foreground">
              Have questions? We&apos;re happy to help. Reach out via phone, email, or WhatsApp.
            </p>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Phone size={18} className="text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">+39 0577 123 456</p>
                  <p className="text-xs text-muted-foreground">Mon-Sun, 8am-8pm</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Mail size={18} className="text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">hello@casagalati.com</p>
                  <p className="text-xs text-muted-foreground">We reply within 2 hours</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Globe size={18} className="text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">@casagalatiTuscany</p>
                  <p className="text-xs text-muted-foreground">Follow us for updates</p>
                </div>
              </div>
            </div>
            <Button onClick={open} size="lg" className="w-full lg:w-auto px-8">
              <CalendarCheck size={18} />
              Book Your Stay
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card">
        <div className="mx-auto max-w-5xl px-6 py-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <p className="font-bold text-foreground">Casa Galati</p>
              <p className="text-xs text-muted-foreground">Boutique Rooms · Toscana, Italy</p>
            </div>
            <p className="text-xs text-muted-foreground">
              © 2026 Casa Galati. All rights reserved.
            </p>
          </div>
        </div>
      </footer>

      {/* Floating CTA - mobile */}
      <div className="fixed bottom-0 left-0 right-0 z-40 p-4 bg-background/95 backdrop-blur border-t border-border lg:hidden">
        <Button onClick={open} className="w-full" size="lg">
          <CalendarCheck size={18} />
          Check Availability — from €{lowestPrice}/night
        </Button>
      </div>

      <BookingWidget />
      <ConciergeChat propertyName="Casa Galati" />
    </div>
  );
}

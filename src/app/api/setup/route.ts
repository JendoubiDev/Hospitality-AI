import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  const { propertyName, address, description, rooms, extras } = await request.json();
  const supabase = createAdminClient();

  // Create property
  const { data: property, error: propError } = await supabase
    .from("properties")
    .insert({ name: propertyName, address, description })
    .select("id")
    .single();

  if (propError || !property) {
    return NextResponse.json({ error: propError?.message || "Failed to create property" }, { status: 500 });
  }

  // Create rooms
  for (const room of rooms) {
    await supabase.from("rooms").insert({
      property_id: property.id,
      name: room.name,
      type: room.type,
      price: Number(room.price),
      max_guests: Number(room.maxGuests) || 2,
      size_sqm: Number(room.sizeSqm) || null,
      amenities: room.amenities.split(",").map((a: string) => a.trim()).filter(Boolean),
      description: room.description || null,
      emoji: room.emoji || "🏠",
      photos: room.photos || [],
    });
  }

  // Create extras
  for (const extra of extras) {
    await supabase.from("extras").insert({
      property_id: property.id,
      name: extra.name,
      price: Number(extra.price),
      unit: extra.unit,
      icon: extra.icon || "🎁",
    });
  }

  return NextResponse.json({ success: true, propertyId: property.id });
}

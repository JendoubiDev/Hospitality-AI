import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPropertyId, getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { rateLimit } from "@/lib/rate-limit";

// B-4: cap free-text CSV fields so an import can't write oversized values.
const cap = (v: unknown, n: number): string => String(v ?? "").slice(0, n);

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`import:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const auth = await requireAuth({ requireOwner: true }); // C-2: CRM import — owner only
  if (auth.error) return auth.error;

  const body = await request.json();
  const { type, rows, mapping } = body;

  if (!type || !Array.isArray(rows) || !mapping) {
    return NextResponse.json({ error: "Missing type, rows, or mapping" }, { status: 400 });
  }

  if (rows.length > 500) {
    return NextResponse.json({ error: "Maximum 500 rows per import" }, { status: 400 });
  }

  const supabase = createAdminClient();
  const propertyId = await getPropertyId();
  const ownedIds = await getOwnedPropertyIds(auth.user.id);

  let imported = 0;
  let updated = 0;
  let skipped = 0;
  const errors: string[] = [];

  if (type === "guests") {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const name = cap(row[mapping.name], 200);
      // #315: store/match guests by lowercased email (no case-split rows).
      const email = cap(row[mapping.email], 320).trim().toLowerCase();
      const phone = cap(row[mapping.phone], 50);
      const language = cap(row[mapping.language], 12);
      const notes = cap(row[mapping.notes], 2000);

      if (!email || !email.includes("@")) {
        errors.push(`Row ${i + 1}: invalid or missing email`);
        skipped++;
        continue;
      }

      if (!name) {
        errors.push(`Row ${i + 1}: missing name`);
        skipped++;
        continue;
      }

      // Check existing
      const { data: existing } = await supabase
        .from("guests")
        .select("id")
        .eq("email", email)
        .maybeSingle();

      if (existing) {
        // B-4: guests.email is globally unique — one shared row per email across
        // ALL tenants, with no owner column. Only overwrite an existing guest's
        // PII if that guest is already linked to THIS owner (has a booking at an
        // owned property); otherwise an import would clobber another tenant's
        // contact. Not-linked emails are left untouched and reported.
        const { data: ownedLink } = await supabase
          .from("bookings")
          .select("id, rooms!inner(property_id)")
          .eq("guest_id", existing.id)
          .in("rooms.property_id", ownedIds)
          .limit(1)
          .maybeSingle();
        if (ownedLink) {
          await supabase.from("guests").update({ name, phone, language, notes }).eq("id", existing.id);
          updated++;
        } else {
          errors.push(`Row ${i + 1}: a guest with this email already exists under another account and was not modified`);
          skipped++;
        }
      } else {
        await supabase.from("guests").insert({ name, email, phone, language, notes, visits_count: 0 });
        imported++;
      }
    }
  }

  if (type === "bookings") {
    // Get rooms for name matching
    const { data: rooms } = await supabase
      .from("rooms")
      .select("id, name")
      .eq("property_id", propertyId);

    const roomMap = new Map((rooms || []).map((r) => [r.name.toLowerCase(), r.id]));

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      // #315: match guests by lowercased email (consistent with guest import).
      const guestEmail = (row[mapping.guest_email] || "").trim().toLowerCase();
      const roomName = row[mapping.room_name] || "";
      const checkIn = row[mapping.check_in] || "";
      const checkOut = row[mapping.check_out] || "";
      const status = row[mapping.status] || "confirmed";
      const total = parseFloat(row[mapping.total] || "0");
      const bookingRef = row[mapping.booking_ref] || "";

      if (!guestEmail || !checkIn || !checkOut) {
        errors.push(`Row ${i + 1}: missing email, check-in, or check-out`);
        skipped++;
        continue;
      }

      // Find guest
      const { data: guest } = await supabase
        .from("guests")
        .select("id")
        .eq("email", guestEmail)
        .single();

      if (!guest) {
        errors.push(`Row ${i + 1}: guest ${guestEmail} not found (import guests first)`);
        skipped++;
        continue;
      }

      // B·N-3: guests.email is globally unique with no owner column (same
      // constraint as B-4). Linking this booking to an existing guest row
      // would surface that guest's name/phone/notes in this host's CRM via
      // the new booking's join — safe for a brand-new guest (no bookings
      // anywhere yet) or one already tied to this host's own properties, but
      // not for a guest we can prove belongs to a DIFFERENT tenant. Check
      // for a foreign booking rather than requiring a pre-existing owned one,
      // so the normal "import guests.csv, then bookings.csv" workflow still
      // works for guests this host just created.
      const { data: foreignLink } = await supabase
        .from("bookings")
        .select("id, rooms!inner(property_id)")
        .eq("guest_id", guest.id)
        .not("rooms.property_id", "in", `(${ownedIds.join(",")})`)
        .limit(1)
        .maybeSingle();

      if (foreignLink) {
        errors.push(`Row ${i + 1}: guest ${guestEmail} belongs to another account and cannot be imported here`);
        skipped++;
        continue;
      }

      // Find room
      const roomId = roomMap.get(roomName.toLowerCase());
      if (!roomId) {
        errors.push(`Row ${i + 1}: room "${roomName}" not found`);
        skipped++;
        continue;
      }

      // Check duplicate by ref
      if (bookingRef) {
        const { data: existingBooking } = await supabase
          .from("bookings")
          .select("id")
          .eq("booking_ref", bookingRef)
          .single();

        if (existingBooking) {
          skipped++;
          continue;
        }
      }

      // Parse dates
      const ciDate = parseDate(checkIn);
      const coDate = parseDate(checkOut);
      if (!ciDate || !coDate) {
        errors.push(`Row ${i + 1}: invalid date format`);
        skipped++;
        continue;
      }

      const validStatuses = ["pending", "confirmed", "checked-in", "checked-out", "cancelled"];
      const normalizedStatus = validStatuses.includes(status.toLowerCase()) ? status.toLowerCase() : "confirmed";

      const ref = bookingRef || `IMP-${String(i + 1).padStart(4, "0")}`;

      await supabase.from("bookings").insert({
        room_id: roomId,
        guest_id: guest.id,
        check_in: ciDate,
        check_out: coDate,
        status: normalizedStatus,
        total: total || 0,
        paid: normalizedStatus === "confirmed" || normalizedStatus === "checked-out" ? total : 0,
        booking_ref: ref,
        channel: "import",
      });

      imported++;
    }
  }

  if (type === "rooms") {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const name = cap(row[mapping.name], 200);
      const roomType = cap(row[mapping.type], 50) || "Double";
      const price = parseFloat(row[mapping.price] || "0");
      const maxGuests = parseInt(row[mapping.max_guests] || "2", 10);
      const amenities = cap(row[mapping.amenities], 1000).split(",").map((a: string) => a.trim()).filter(Boolean).slice(0, 50);
      const description = cap(row[mapping.description], 2000);

      if (!name) {
        errors.push(`Row ${i + 1}: missing room name`);
        skipped++;
        continue;
      }

      // Check duplicate
      const { data: existing } = await supabase
        .from("rooms")
        .select("id")
        .eq("property_id", propertyId)
        .eq("name", name)
        .single();

      if (existing) {
        skipped++;
        continue;
      }

      await supabase.from("rooms").insert({
        property_id: propertyId,
        name,
        type: roomType,
        price: price || 80,
        max_guests: maxGuests || 2,
        amenities,
        description: description || null,
        active: true,
        photos: [],
      });

      imported++;
    }
  }

  return NextResponse.json({ imported, updated, skipped, errors: errors.slice(0, 20) });
}

function parseDate(dateStr: string): string | null {
  // Try ISO format: YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;

  // Try DD/MM/YYYY or DD.MM.YYYY
  const euMatch = dateStr.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  if (euMatch) {
    return `${euMatch[3]}-${euMatch[2].padStart(2, "0")}-${euMatch[1].padStart(2, "0")}`;
  }

  // Try MM/DD/YYYY
  const usMatch = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (usMatch) {
    return `${usMatch[3]}-${usMatch[1].padStart(2, "0")}-${usMatch[2].padStart(2, "0")}`;
  }

  // Try Date object
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) return d.toISOString().split("T")[0];

  return null;
}

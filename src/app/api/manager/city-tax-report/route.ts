import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getScopedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeCurrency, type BookingCurrency } from "@/lib/currency";
import {
  buildCityTaxReport,
  monthBounds,
  reportToCsv,
  type CityTaxBookingRow,
} from "@/lib/pricing/city-tax-report";

// GET /api/manager/city-tax-report?month=YYYY-MM&format=csv|json
// Monthly person-nights + collected tourist-tax report for the host's
// communal declaration. Aggregated across the active property scope; never
// sums across currencies (EUR/CHF kept separate).
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const month = request.nextUrl.searchParams.get("month") ?? "";
    const format = request.nextUrl.searchParams.get("format") === "csv" ? "csv" : "json";

    const bounds = monthBounds(month);
    if (!bounds) {
      return NextResponse.json(
        { error: "Invalid month — expected format YYYY-MM" },
        { status: 400 },
      );
    }

    const targetIds = await getScopedPropertyIds(auth.user.id);
    if (targetIds.length === 0) {
      const empty = {
        month,
        person_nights: 0,
        tax_total_by_currency: {},
        bookings_count: 0,
        excluded_manual_count: 0,
      };
      if (format === "csv") {
        return new NextResponse(reportToCsv({ ...empty, lines: [] }), {
          headers: csvHeaders(month),
        });
      }
      return NextResponse.json(empty);
    }

    const supabase = createAdminClient();

    // Per-property currency map — totals are bucketed per currency, never summed.
    const { data: props } = await supabase
      .from("properties")
      .select("id, currency")
      .in("id", targetIds);
    const currencyOf = new Map<string, BookingCurrency>(
      (props ?? []).map((p) => [
        p.id as string,
        normalizeCurrency((p as { currency?: string }).currency),
      ]),
    );

    const monthStartDate = bounds.start.toISOString().split("T")[0];
    const monthEndDate = bounds.end.toISOString().split("T")[0];

    // Bookings whose stay intersects the month: check_in < monthEnd AND
    // check_out > monthStart. Excludes cancelled + archived.
    const { data: bookings, error } = await supabase
      .from("bookings")
      .select(
        "booking_ref, check_in, check_out, adults, children, city_tax_amount, city_tax_collect, rooms!inner(property_id)",
      )
      .in("rooms.property_id", targetIds)
      .neq("status", "cancelled")
      .is("archived_at", null)
      .lt("check_in", monthEndDate)
      .gt("check_out", monthStartDate);

    if (error) throw error;

    const rows: CityTaxBookingRow[] = (
      (bookings ?? []) as unknown as Array<{
        booking_ref: string | null;
        check_in: string;
        check_out: string;
        adults: number | null;
        children: number | null;
        city_tax_amount: number | null;
        city_tax_collect: string | null;
        rooms: { property_id: string } | null;
      }>
    ).map((b) => ({
      booking_ref: b.booking_ref,
      check_in: b.check_in,
      check_out: b.check_out,
      adults: b.adults,
      children: b.children,
      city_tax_amount: b.city_tax_amount,
      city_tax_collect: b.city_tax_collect,
      currency: currencyOf.get(b.rooms?.property_id ?? "") ?? "EUR",
    }));

    const report = buildCityTaxReport(rows, month, bounds.start, bounds.end);

    if (format === "csv") {
      return new NextResponse(reportToCsv(report), { headers: csvHeaders(month) });
    }

    return NextResponse.json({
      month: report.month,
      person_nights: report.person_nights,
      tax_total_by_currency: report.tax_total_by_currency,
      bookings_count: report.bookings_count,
      excluded_manual_count: report.excluded_manual_count,
    });
  } catch (err) {
    console.error("[/api/manager/city-tax-report]", err);
    return NextResponse.json({ error: "Failed to build report" }, { status: 500 });
  }
}

function csvHeaders(month: string): Record<string, string> {
  return {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="city-tax-${month}.csv"`,
  };
}

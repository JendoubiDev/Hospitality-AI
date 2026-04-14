import { NextRequest, NextResponse } from "next/server";
import ical, { ICalCalendarMethod } from "ical-generator";

/**
 * Test iCal feed that simulates an OTA (Booking.com/Airbnb) calendar.
 * Use this URL as an import feed in Bedly to test the channel sync.
 *
 * Usage: /api/ical/test-feed?scenario=busy (or: empty, single, overlap)
 */
export async function GET(request: NextRequest) {
  const scenario = request.nextUrl.searchParams.get("scenario") || "busy";

  const calendar = ical({
    name: "Test OTA Calendar (Simulated Booking.com)",
    prodId: { company: "TestOTA", product: "Simulated Channel" },
    method: ICalCalendarMethod.PUBLISH,
  });

  const today = new Date();
  const d = (daysFromNow: number) => {
    const date = new Date(today);
    date.setDate(date.getDate() + daysFromNow);
    return date;
  };

  switch (scenario) {
    case "busy":
      // 3 bookings in the next 30 days
      calendar.createEvent({
        start: d(2),
        end: d(5),
        summary: "Maria Rossi - Booking.com",
        description: "Reservation #BK-2847193",
        id: "test-ota-booking-1",
        allDay: true,
      });
      calendar.createEvent({
        start: d(10),
        end: d(13),
        summary: "Hans Müller - Booking.com",
        description: "Reservation #BK-3918274",
        id: "test-ota-booking-2",
        allDay: true,
      });
      calendar.createEvent({
        start: d(20),
        end: d(23),
        summary: "Sophie Dubois - Booking.com",
        description: "Reservation #BK-4829361",
        id: "test-ota-booking-3",
        allDay: true,
      });
      break;

    case "single":
      // 1 booking next week
      calendar.createEvent({
        start: d(7),
        end: d(10),
        summary: "John Smith - Airbnb",
        description: "Reservation #HMFA83921",
        id: "test-ota-airbnb-1",
        allDay: true,
      });
      break;

    case "overlap":
      // Booking that overlaps with tomorrow (to test conflict detection)
      calendar.createEvent({
        start: d(0),
        end: d(3),
        summary: "Overlap Test Guest - Booking.com",
        description: "Reservation #BK-OVERLAP",
        id: "test-ota-overlap-1",
        allDay: true,
      });
      break;

    case "empty":
    default:
      // Empty calendar — no bookings
      break;
  }

  const icsContent = calendar.toString();

  return new NextResponse(icsContent, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": "attachment; filename=test-ota.ics",
      "Cache-Control": "no-cache",
    },
  });
}

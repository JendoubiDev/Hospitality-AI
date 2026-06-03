export interface BookingInterval {
  checkIn: string;   // YYYY-MM-DD
  checkOut: string;  // YYYY-MM-DD
  totalPaid: number; // booking total revenue
}

export interface MonthOccupancy {
  year: number;
  month: number; // 1-12
  daysInMonth: number;
  bookedNights: number;
  occupancyPct: number;
  avgNightlyRate: number; // 0 if no bookings in this month
}

export interface OccupancySummary {
  months: MonthOccupancy[];
  peakMonth: MonthOccupancy | null;
  lowMonth: MonthOccupancy | null;
  avgOccupancyPct: number;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function nightsInMonth(checkIn: string, checkOut: string, year: number, month: number): number {
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0, 23, 59, 59, 999);
  const start = new Date(Math.max(new Date(checkIn).getTime(), monthStart.getTime()));
  const end = new Date(Math.min(new Date(checkOut).getTime(), monthEnd.getTime()));
  if (start >= end) return 0;
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

export function buildOccupancySummary(
  bookings: BookingInterval[],
  lookbackMonths: number,
  /** Override current date for testing. Default: new Date(). */
  now = new Date(),
): OccupancySummary {
  const months: MonthOccupancy[] = [];

  for (let i = lookbackMonths - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const dim = daysInMonth(year, month);

    let bookedNights = 0;
    let totalRevenue = 0;
    let totalNightsForRate = 0;

    for (const b of bookings) {
      const nights = nightsInMonth(b.checkIn, b.checkOut, year, month);
      if (nights > 0) {
        const stayNights = Math.max(
          1,
          Math.round(
            (new Date(b.checkOut).getTime() - new Date(b.checkIn).getTime()) / 86_400_000,
          ),
        );
        bookedNights += nights;
        totalNightsForRate += nights;
        totalRevenue += (b.totalPaid / stayNights) * nights;
      }
    }

    months.push({
      year,
      month,
      daysInMonth: dim,
      bookedNights: Math.min(bookedNights, dim),
      occupancyPct: Math.min(100, (bookedNights / dim) * 100),
      avgNightlyRate: totalNightsForRate > 0 ? totalRevenue / totalNightsForRate : 0,
    });
  }

  const avgOccupancyPct =
    months.reduce((s, m) => s + m.occupancyPct, 0) / Math.max(1, months.length);
  const sorted = [...months].sort((a, b) => b.occupancyPct - a.occupancyPct);

  return {
    months,
    peakMonth: sorted[0] ?? null,
    lowMonth: sorted[sorted.length - 1] ?? null,
    avgOccupancyPct,
  };
}

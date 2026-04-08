import type { BookingStatus } from "@/lib/supabase/types";

const styles: Record<BookingStatus, string> = {
  confirmed: "bg-green-100 text-green-700",
  pending: "bg-yellow-100 text-yellow-700",
  "checked-in": "bg-blue-100 text-blue-700",
  "checked-out": "bg-gray-100 text-gray-500",
  cancelled: "bg-red-100 text-red-700",
};

export default function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span className={`inline-block rounded-lg px-2.5 py-1 text-xs font-semibold capitalize ${styles[status]}`}>
      {status.replace("-", " ")}
    </span>
  );
}

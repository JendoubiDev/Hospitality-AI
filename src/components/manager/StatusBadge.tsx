import type { BookingStatus } from "@/lib/supabase/types";
import { Badge } from "@/components/ui/badge";

const variantMap: Record<BookingStatus, "success" | "warning" | "info" | "secondary" | "destructive"> = {
  confirmed: "success",
  pending: "warning",
  "checked-in": "info",
  "checked-out": "secondary",
  cancelled: "destructive",
};

export default function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <Badge variant={variantMap[status]}>
      {status.replace("-", " ")}
    </Badge>
  );
}

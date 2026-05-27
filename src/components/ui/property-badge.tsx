import { cn } from "@/lib/utils";
import { propertyColor, propertyLabel } from "@/lib/scope/property-color";

interface PropertyBadgeProps {
  propertyId: string;
  propertyName: string | null | undefined;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Color-coded pill identifying which property an item belongs to.
 * Color is deterministic from propertyId. Used in aggregate list pages
 * (Rooms, Bookings, Calendar, Inbox, Tasks, Guests) when the user has
 * multiple properties.
 */
export function PropertyBadge({
  propertyId,
  propertyName,
  size = "sm",
  className,
}: PropertyBadgeProps) {
  const color = propertyColor(propertyId);
  const label = propertyLabel(propertyName, propertyId);
  const accessibleName = propertyName?.trim() || label;

  return (
    <span
      aria-label={`Property: ${accessibleName}`}
      className={cn(
        "inline-flex items-center font-semibold tracking-wide rounded-full ring-1 ring-inset",
        color.bg,
        color.fg,
        color.ring,
        size === "sm" && "text-xs px-2 py-0.5",
        size === "md" && "text-sm px-2.5 py-1",
        className,
      )}
    >
      {label}
    </span>
  );
}

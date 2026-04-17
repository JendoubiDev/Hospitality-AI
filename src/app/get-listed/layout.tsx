import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Get listed on Booking.com & Airbnb — Bedly AI Listing Assistant",
  description: "Stop paying 45% to your agency. Bedly's AI generates optimized listings for Booking.com and Airbnb in minutes. Keep 89% of your revenue. Free plan available.",
  openGraph: {
    title: "From invisible to bookable — Bedly AI Listing Assistant",
    description: "Your agency takes 45%. Bedly takes 2%. AI generates your OTA listings, and you keep 89% of your revenue.",
  },
};

export default function GetListedLayout({ children }: { children: React.ReactNode }) {
  return children;
}

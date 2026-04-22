import { redirect } from "next/navigation";

// Signup is unified into /login (email-first + OTP, see auth v2 spec).
// This redirect preserves inbound links from marketing pages and old emails.
export default function SignupPage() {
  redirect("/login");
}

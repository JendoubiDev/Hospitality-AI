import { redirect } from "next/navigation";

// Passwordless — there's no password to reset. Any legacy reset-password
// link lands on /login where an OTP will sign the user in.
export default function ResetPasswordPage() {
  redirect("/login");
}

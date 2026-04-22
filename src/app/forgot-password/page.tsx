import { redirect } from "next/navigation";

// Passwordless — there's no password to forget. Enter your email on /login
// and an OTP will sign you in.
export default function ForgotPasswordPage() {
  redirect("/login");
}

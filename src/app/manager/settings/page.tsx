"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SettingsPage() {
  const router = useRouter();
  useEffect(() => { router.replace("/manager/settings/property"); }, [router]);
  return null;
}

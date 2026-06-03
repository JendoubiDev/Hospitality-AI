"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUserRole } from "@/lib/hooks/useUserRole";

export default function SettingsPage() {
  const router = useRouter();
  const { userRole, loading } = useUserRole();
  useEffect(() => {
    if (loading) return;
    const isCollaborator = userRole?.role === "collaborator";
    router.replace(isCollaborator ? "/manager/settings/account" : "/manager/settings/property");
  }, [router, userRole, loading]);
  return null;
}

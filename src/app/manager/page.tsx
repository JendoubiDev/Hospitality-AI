"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUserRole } from "@/lib/hooks/useUserRole";

export default function ManagerPage() {
  const router = useRouter();
  const { userRole, loading } = useUserRole();

  useEffect(() => {
    if (loading) return;
    if (userRole?.role === "collaborator") {
      router.replace("/manager/tasks");
    } else {
      router.replace("/manager/home");
    }
  }, [loading, userRole, router]);

  // Render nothing while redirecting
  return null;
}

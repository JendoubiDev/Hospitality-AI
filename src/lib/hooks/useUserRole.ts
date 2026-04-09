"use client";
import { useState, useEffect } from "react";

export type UserRole = {
  role: "manager" | "collaborator";
  name: string;
  teamMemberId: string | null;
} | null;

export function useUserRole() {
  const [userRole, setUserRole] = useState<UserRole>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/auth/role")
      .then((r) => r.json())
      .then((data) => setUserRole(data.role ? data : null))
      .catch(() => setUserRole(null))
      .finally(() => setLoading(false));
  }, []);

  return { userRole, loading };
}

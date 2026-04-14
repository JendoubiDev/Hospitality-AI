import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Team Collaboration — Bedly",
  description: "Run your B&B as a team. Invite members, assign roles, AI task assignment, shared inbox, activity timeline. Included in Pro and Business plans.",
  openGraph: {
    title: "Team Collaboration — Bedly",
    description: "Invite your team, assign tasks, control access. AI handles coordination so you can focus on hosting.",
    url: "https://bedly.io/features/team",
    siteName: "Bedly",
    type: "website",
  },
  alternates: {
    canonical: "https://bedly.io/features/team",
  },
};

export default function TeamLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style>{`html { scroll-behavior: smooth; }`}</style>
      {children}
    </>
  );
}

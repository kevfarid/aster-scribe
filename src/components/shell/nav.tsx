"use client";

import { Spinner } from "@chakra-ui/react";
import { AudioLines, LayoutTemplate, type LucideIcon, Radio, Users } from "lucide-react";
import { useLinkStatus } from "next/link";

export const NAV = [
  { href: "/sessions", label: "Sessions", icon: AudioLines },
  { href: "/patients", label: "Patients", icon: Users },
  { href: "/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/ambient", label: "Ambient", icon: Radio },
];

export const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Section icon; swaps to a spinner while its link's navigation is pending. Use inside a <Link>. */
export function NavIcon({ icon: Icon, active, size }: { icon: LucideIcon; active: boolean; size: number }) {
  const { pending } = useLinkStatus();
  return pending ? (
    <Spinner size="sm" color="brand.fg" />
  ) : (
    <Icon size={size} strokeWidth={active ? 2.25 : 1.75} />
  );
}

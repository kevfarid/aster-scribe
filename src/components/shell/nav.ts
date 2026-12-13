import { AudioLines, LayoutTemplate, Users } from "lucide-react";

export const NAV = [
  { href: "/sessions", label: "Sessions", icon: AudioLines },
  { href: "/patients", label: "Patients", icon: Users },
  { href: "/templates", label: "Templates", icon: LayoutTemplate },
];

export const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

"use client";

import { Box, Flex } from "@chakra-ui/react";
import { usePathname } from "next/navigation";
import type { SessionListItem } from "@/lib/types";
import { MobileNav } from "./MobileNav";
import { NavRail } from "./NavRail";
import { SessionList } from "./SessionList";
import { ShellProvider, useShell } from "./ShellContext";

const SESSION_DETAIL = /^\/sessions\/[^/]+$/;

export function AppShell(props: { children: React.ReactNode; sessions: SessionListItem[]; userEmail: string }) {
  return (
    <ShellProvider>
      <ShellLayout {...props} />
    </ShellProvider>
  );
}

/**
 * Mobile first: phones get full-bleed pages with a bottom tab bar; from md the
 * icon rail appears and pages sit in a rounded canvas; from lg the session list
 * column is shown next to session pages.
 */
function ShellLayout({
  children,
  sessions,
  userEmail,
}: {
  children: React.ReactNode;
  sessions: SessionListItem[];
  userEmail: string;
}) {
  const pathname = usePathname();
  const { listOpen } = useShell();
  const inSessions = pathname === "/sessions" || pathname.startsWith("/sessions/");
  // The session workspace lays out its own toolbar, canvas, side panel and phone action bar.
  const ownsLayout = SESSION_DETAIL.test(pathname);
  const showList = inSessions && listOpen;

  return (
    <Flex h="100dvh" overflow="hidden" bg={{ base: "bg.panel", md: "bg.sidebar" }} direction={{ base: "column", md: "row" }}>
      <NavRail userEmail={userEmail} />
      {showList && (
        <Box hideBelow="lg" h="full">
          <SessionList sessions={sessions} />
        </Box>
      )}
      <Box as="main" flex="1" minW="0" minH="0" ps={{ base: "0", lg: showList ? "1" : "0" }}>
        {ownsLayout ? (
          children
        ) : (
          <Box h="full" py={{ base: "0", md: "2" }} pe={{ base: "0", md: "2" }}>
            <Box
              h="full"
              bg="bg.panel"
              rounded={{ base: "none", md: "2xl" }}
              borderWidth={{ base: "0", md: "1px" }}
              borderColor="border.muted"
              overflow="auto"
            >
              {children}
            </Box>
          </Box>
        )}
      </Box>
      {!ownsLayout && <MobileNav userEmail={userEmail} />}
    </Flex>
  );
}

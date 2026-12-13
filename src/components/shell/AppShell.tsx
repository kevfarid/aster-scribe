"use client";

import { Box, Flex } from "@chakra-ui/react";
import { usePathname } from "next/navigation";
import type { SessionListItem } from "@/lib/types";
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
  // The session workspace lays out its own toolbar, canvas and side panel.
  const ownsLayout = SESSION_DETAIL.test(pathname);

  return (
    <Flex h="100dvh" overflow="hidden" bg="bg.sidebar">
      <NavRail userEmail={userEmail} />
      {inSessions && listOpen && (
        <Box display={{ base: "none", lg: "block" }} h="full">
          <SessionList sessions={sessions} />
        </Box>
      )}
      <Box as="main" flex="1" minW="0" h="full" ps={{ base: "0", lg: inSessions && listOpen ? "1" : "0" }}>
        {ownsLayout ? (
          children
        ) : (
          <Box h="full" py="2" pe="2">
            <Box h="full" bg="bg.panel" rounded="2xl" borderWidth="1px" borderColor="border.muted" overflow="auto">
              {children}
            </Box>
          </Box>
        )}
      </Box>
    </Flex>
  );
}

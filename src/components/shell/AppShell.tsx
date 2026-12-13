"use client";

import { Box, Flex } from "@chakra-ui/react";
import { useEffect, useState } from "react";
import type { SessionListItem } from "@/lib/types";
import { Sidebar } from "./Sidebar";

const STORAGE_KEY = "aster.sidebar.collapsed";

export function AppShell({
  children,
  sessions,
  userEmail,
}: {
  children: React.ReactNode;
  sessions: SessionListItem[];
  userEmail: string;
}) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    // Restore the persisted preference after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
  }, []);

  const toggle = () => {
    setCollapsed((c) => {
      localStorage.setItem(STORAGE_KEY, c ? "0" : "1");
      return !c;
    });
  };

  return (
    <Flex h="100dvh" overflow="hidden">
      <Sidebar collapsed={collapsed} onToggle={toggle} sessions={sessions} userEmail={userEmail} />
      <Box as="main" flex="1" minW="0" overflow="auto">
        {children}
      </Box>
    </Flex>
  );
}

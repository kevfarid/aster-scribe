"use client";

import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  IconButton,
  Input,
  InputGroup,
  Separator,
  Stack,
  Text,
} from "@chakra-ui/react";
import {
  History,
  LayoutTemplate,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Users,
} from "lucide-react";
import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ColorModeButton } from "@/components/ui/color-mode";
import { Tooltip } from "@/components/ui/tooltip";
import { Logo } from "@/components/common/Logo";
import { MOCK_MODE } from "@/lib/env";
import { dayGroup, formatTime } from "@/lib/format";
import type { SessionListItem } from "@/lib/types";
import { signOut } from "@/server/actions/auth";
import { createSession } from "@/server/actions/sessions";

const NAV = [
  { href: "/sessions", label: "Sessions", icon: History },
  { href: "/patients", label: "Patients", icon: Users },
  { href: "/templates", label: "Templates", icon: LayoutTemplate },
];

export function Sidebar({
  collapsed,
  onToggle,
  sessions,
  userEmail,
}: {
  collapsed: boolean;
  onToggle: () => void;
  sessions: SessionListItem[];
  userEmail: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const map = new Map<string, SessionListItem[]>();
    for (const s of sessions) {
      const g = dayGroup(s.created_at);
      map.set(g, [...(map.get(g) ?? []), s]);
    }
    return [...map.entries()];
  }, [sessions]);

  return (
    <Flex
      as="aside"
      direction="column"
      w={collapsed ? "64px" : "272px"}
      flexShrink={0}
      bg="bg.sidebar"
      borderRightWidth="1px"
      borderColor="border.muted"
      transition="width 0.2s ease"
      overflow="hidden"
    >
      <HStack px="3" h="14" justify={collapsed ? "center" : "space-between"} flexShrink={0}>
        {!collapsed && (
          <NextLink href="/sessions">
            <Logo />
          </NextLink>
        )}
        <Tooltip content={collapsed ? "Expand sidebar" : "Collapse sidebar"} positioning={{ placement: "right" }}>
          <IconButton aria-label="Toggle sidebar" variant="ghost" size="sm" onClick={onToggle} color="fg.muted">
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </IconButton>
        </Tooltip>
      </HStack>

      <Stack px="3" gap="3" flexShrink={0}>
        <form action={createSession}>
          {collapsed ? (
            <Tooltip content="New session" positioning={{ placement: "right" }}>
              <IconButton type="submit" aria-label="New session" size="sm" w="full">
                <Plus />
              </IconButton>
            </Tooltip>
          ) : (
            <Button type="submit" size="sm" w="full">
              <Plus /> New session
            </Button>
          )}
        </form>

        {!collapsed && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              router.push(`/sessions${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`);
            }}
          >
            <InputGroup startElement={<Search size={14} />}>
              <Input
                size="sm"
                placeholder="Search sessions, patients, notes"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                bg="bg.panel"
              />
            </InputGroup>
          </form>
        )}

        <Stack gap="0.5">
          {NAV.map(({ href, label, icon: Icon }) => {
            // Child pages keep their section highlighted (e.g. /patients/[id]); sessions use the recent list.
            const active = pathname === href || (href !== "/sessions" && pathname.startsWith(`${href}/`));
            const button = (
              <Button
                asChild
                variant="ghost"
                size="sm"
                w="full"
                justifyContent={collapsed ? "center" : "flex-start"}
                px={collapsed ? "0" : "2.5"}
                color={active ? "fg" : "fg.muted"}
                bg={active ? "bg.emphasized" : undefined}
                fontWeight={active ? "semibold" : "medium"}
                _hover={{ bg: active ? "bg.emphasized" : "bg.muted", color: "fg" }}
              >
                <NextLink href={href} aria-label={label}>
                  <Icon />
                  {!collapsed && label}
                </NextLink>
              </Button>
            );
            return collapsed ? (
              <Tooltip key={href} content={label} positioning={{ placement: "right" }}>
                {button}
              </Tooltip>
            ) : (
              <Box key={href}>{button}</Box>
            );
          })}
        </Stack>
      </Stack>

      <Separator my="3" borderColor="border.muted" />

      <Box flex="1" overflowY="auto" px="3" pb="3">
        {!collapsed &&
          (sessions.length === 0 ? (
            <Text textStyle="xs" color="fg.subtle" px="2">
              No sessions yet. Start one to record a consultation.
            </Text>
          ) : (
            <Stack gap="4">
              {groups.map(([group, items]) => (
                <Stack key={group} gap="0.5">
                  <Text textStyle="xs" fontWeight="medium" color="fg.subtle" px="2" mb="1">
                    {group}
                  </Text>
                  {items.map((s) => {
                    const active = pathname === `/sessions/${s.id}`;
                    return (
                      <Box
                        key={s.id}
                        asChild
                        display="block"
                        w="full"
                        px="2"
                        py="1.5"
                        rounded="md"
                        bg={active ? "bg.panel" : undefined}
                        shadow={active ? "xs" : undefined}
                        _hover={{ bg: active ? "bg.panel" : "bg.muted" }}
                      >
                        <NextLink href={`/sessions/${s.id}`}>
                          <Text textStyle="sm" fontWeight={active ? "medium" : "normal"} truncate>
                            {s.title}
                          </Text>
                          <Text textStyle="xs" color="fg.muted" truncate>
                            {s.patient?.full_name ?? "No patient"} · {formatTime(s.created_at)}
                          </Text>
                        </NextLink>
                      </Box>
                    );
                  })}
                </Stack>
              ))}
            </Stack>
          ))}
      </Box>

      <HStack
        px="3"
        h="14"
        borderTopWidth="1px"
        borderColor="border.muted"
        justify={collapsed ? "center" : "space-between"}
        flexShrink={0}
        gap="1"
      >
        {!collapsed && (
          <Stack gap="0.5" flex="1" minW="0">
            {MOCK_MODE && (
              <Badge size="xs" colorPalette="orange" variant="subtle" w="fit-content">
                Demo mode
              </Badge>
            )}
            <Text textStyle="xs" color="fg.muted" truncate title={userEmail}>
              {userEmail}
            </Text>
          </Stack>
        )}
        {!collapsed && <ColorModeButton color="fg.muted" />}
        <form action={signOut}>
          <Tooltip content="Sign out">
            <IconButton type="submit" aria-label="Sign out" variant="ghost" size="sm" color="fg.muted">
              <LogOut />
            </IconButton>
          </Tooltip>
        </form>
      </HStack>
    </Flex>
  );
}

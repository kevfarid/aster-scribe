"use client";

import { SubmitButton } from "@/components/common/Pending";
import { Avatar, Box, Collapsible, Flex, HStack, IconButton, Input, InputGroup, Spinner, Stack, Text } from "@chakra-ui/react";
import { ChevronDown, PanelLeftClose, Plus, Search, UserRound, X } from "lucide-react";
import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLinkStatus } from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Tooltip } from "@/components/ui/tooltip";
import { dayGroup, formatShortDate, formatTime } from "@/lib/format";
import type { SessionListItem } from "@/lib/types";
import { createSession } from "@/server/actions/sessions";
import { useShell } from "./ShellContext";

/** Dashed placeholder shown where a session has no patient yet. */
export function PatientAvatar({ name, size = "sm" }: { name: string | null; size?: "xs" | "sm" }) {
  if (name) {
    return (
      <Avatar.Root size={size} colorPalette="brand" variant="subtle" flexShrink={0}>
        <Avatar.Fallback name={name.replace(/\(.*?\)/g, "").trim() || name} />
      </Avatar.Root>
    );
  }
  return (
    <Box
      boxSize={size === "xs" ? "6" : "8"}
      rounded="full"
      borderWidth="1.5px"
      borderStyle="dashed"
      borderColor="border.emphasized"
      color="fg.subtle"
      display="grid"
      placeItems="center"
      flexShrink={0}
    >
      <UserRound size={size === "xs" ? 12 : 14} />
    </Box>
  );
}

/** Second column: the clinician's sessions grouped by day, with quick filter. */
export function SessionList({ sessions }: { sessions: SessionListItem[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const { toggleList } = useShell();
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [searchPending, startSearch] = useTransition();

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<string, SessionListItem[]>();
    for (const s of sessions) {
      if (q && !`${s.title} ${s.patient?.full_name ?? ""}`.toLowerCase().includes(q)) continue;
      const g = dayGroup(s.created_at);
      map.set(g, [...(map.get(g) ?? []), s]);
    }
    return [...map.entries()];
  }, [sessions, query]);

  return (
    <Flex as="aside" aria-label="Sessions" direction="column" w="300px" flexShrink={0} h="full" minH="0">
      <HStack h="14" px="3" justify="space-between" flexShrink={0}>
        <HStack gap="2" textStyle="sm" fontWeight="medium">
          <NextLink href="/sessions">
            <Text _hover={{ textDecoration: "underline" }}>Sessions</Text>
          </NextLink>
          <Text color="fg.subtle">/</Text>
          <Text color="fg.muted">My sessions</Text>
        </HStack>
        <Tooltip content="Hide session list">
          <IconButton aria-label="Hide session list" variant="ghost" size="sm" color="fg.muted" onClick={toggleList}>
            <PanelLeftClose />
          </IconButton>
        </Tooltip>
      </HStack>

      <HStack px="3" gap="1" flexShrink={0}>
        {searching ? (
          <form
            style={{ flex: 1 }}
            onSubmit={(e) => {
              e.preventDefault();
              const q = query.trim();
              startSearch(() => router.push(q ? `/sessions?q=${encodeURIComponent(q)}` : "/sessions"));
            }}
          >
            <InputGroup endElement={searchPending ? <Spinner size="xs" color="brand.fg" /> : undefined}>
            <Input
              autoFocus
              size="sm"
              bg="bg.panel"
              placeholder="Filter, or Enter to search notes"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setQuery("");
                  setSearching(false);
                }
              }}
            />
            </InputGroup>
          </form>
        ) : (
          <form action={createSession} style={{ flex: 1 }}>
            <SubmitButton size="md" w="full" justifyContent="flex-start" loadingText="Creating…">
              <Plus /> New session
            </SubmitButton>
          </form>
        )}
        <Tooltip content={searching ? "Close search" : "Search sessions"}>
          <IconButton
            aria-label={searching ? "Close search" : "Search sessions"}
            variant="ghost"
            size="md"
            color="fg.muted"
            onClick={() => {
              setSearching((s) => !s);
              setQuery("");
            }}
          >
            {searching ? <X /> : <Search />}
          </IconButton>
        </Tooltip>
      </HStack>

      <Box flex="1" overflowY="auto" px="2" py="3">
        {groups.length === 0 ? (
          <Text textStyle="xs" color="fg.subtle" px="3" py="2">
            {query ? "No sessions match. Press Enter to search transcripts and notes." : "No sessions yet. Start one to record a consultation."}
          </Text>
        ) : (
          <Stack gap="2">
            {groups.map(([group, items]) => (
              <Collapsible.Root key={group} defaultOpen>
                <Collapsible.Trigger asChild>
                  <HStack
                    as="button"
                    gap="1.5"
                    px="2"
                    py="1.5"
                    w="full"
                    textStyle="sm"
                    fontWeight="medium"
                    cursor="pointer"
                    rounded="md"
                    _hover={{ bg: "bg.muted" }}
                    css={{ "&[data-state=closed] svg": { transform: "rotate(-90deg)" } }}
                  >
                    <ChevronDown size={14} style={{ transition: "transform 0.15s" }} />
                    {group}
                  </HStack>
                </Collapsible.Trigger>
                <Collapsible.Content>
                  <Stack gap="0.5" mt="0.5">
                    {items.map((s) => (
                      <SessionRow key={s.id} session={s} active={pathname === `/sessions/${s.id}`} />
                    ))}
                  </Stack>
                </Collapsible.Content>
              </Collapsible.Root>
            ))}
          </Stack>
        )}
      </Box>
    </Flex>
  );
}

export function SessionRow({ session: s, active }: { session: SessionListItem; active: boolean }) {
  return (
    <NextLink href={`/sessions/${s.id}`} aria-current={active ? "page" : undefined}>
      <HStack
        gap="3"
        px="3"
        py="2.5"
        rounded="lg"
        bg={active ? "bg.emphasized" : undefined}
        _hover={{ bg: active ? "bg.emphasized" : "bg.muted" }}
        transition="background 0.15s"
      >
        <PatientAvatar name={s.patient?.full_name ?? null} />
        <Stack gap="0" flex="1" minW="0">
          <HStack justify="space-between" gap="2">
            <Text textStyle="sm" fontWeight="medium" color={s.patient ? "fg" : "fg.muted"} truncate>
              {s.patient?.full_name ?? "Add patient"}
            </Text>
            <RowTime iso={s.created_at} />
          </HStack>
          <HStack justify="space-between" gap="2">
            <Text textStyle="xs" color="fg.muted" truncate>
              {s.title}
            </Text>
            <Text textStyle="xs" color="fg.subtle" flexShrink={0} fontVariantNumeric="tabular-nums">
              {formatShortDate(s.created_at)}
            </Text>
          </HStack>
        </Stack>
      </HStack>
    </NextLink>
  );
}

/** Time of the session; a spinner while the row's navigation is pending. */
function RowTime({ iso }: { iso: string }) {
  const { pending } = useLinkStatus();
  return pending ? (
    <Spinner size="xs" color="brand.fg" flexShrink={0} />
  ) : (
    <Text textStyle="xs" color="fg.muted" flexShrink={0} fontVariantNumeric="tabular-nums">
      {formatTime(iso)}
    </Text>
  );
}

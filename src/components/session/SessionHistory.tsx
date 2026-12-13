"use client";

import { Badge, Box, Button, Container, EmptyState, HStack, Input, InputGroup, Stack, Table, Text, VStack } from "@chakra-ui/react";
import { History, Plus, Search } from "lucide-react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { SessionRow } from "@/components/shell/SessionList";
import { Surface } from "@/components/ui/surface";
import { formatDateTime, formatDuration, STATUS_META } from "@/lib/format";
import type { SessionListItem } from "@/lib/types";
import { createSession } from "@/server/actions/sessions";

export function SessionHistory({ sessions, query }: { sessions: SessionListItem[]; query: string }) {
  const router = useRouter();
  const [value, setValue] = useState(query);

  return (
    <Container maxW="5xl" py={{ base: "6", md: "10" }}>
      <PageHeader
        title="Sessions"
        description="Every consultation with its recordings, transcript, context and documents."
        actions={
          <form action={createSession}>
            <Button type="submit" size="sm">
              <Plus /> New session
            </Button>
          </form>
        }
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          router.push(value.trim() ? `/sessions?q=${encodeURIComponent(value.trim())}` : "/sessions");
        }}
      >
        <InputGroup startElement={<Search size={16} />} mb="5">
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Search by title, patient, transcript or document text"
            bg="bg.panel"
          />
        </InputGroup>
      </form>

      {sessions.length === 0 ? (
        <Surface>
          <EmptyState.Root size="sm">
            <EmptyState.Content>
              <EmptyState.Indicator>
                <History />
              </EmptyState.Indicator>
              <VStack textAlign="center">
                <EmptyState.Title>{query ? `No sessions match “${query}”` : "No sessions yet"}</EmptyState.Title>
                <EmptyState.Description>
                  {query ? "Try a patient name or a word from the transcript." : "Start a session to record your first consultation."}
                </EmptyState.Description>
              </VStack>
            </EmptyState.Content>
          </EmptyState.Root>
        </Surface>
      ) : (
        <>
        {/* Phones: compact rows */}
        <Stack gap="0.5" hideFrom="md" mx="-2">
          {sessions.map((s) => (
            <SessionRow key={s.id} session={s} active={false} />
          ))}
        </Stack>
        <Surface padding="none" overflow="hidden" hideBelow="md">
          <Table.Root size="sm" interactive>
            <Table.Header>
              <Table.Row bg="bg.subtle">
                <Table.ColumnHeader>Session</Table.ColumnHeader>
                <Table.ColumnHeader>Patient</Table.ColumnHeader>
                <Table.ColumnHeader>Date</Table.ColumnHeader>
                <Table.ColumnHeader hideBelow="lg">Duration</Table.ColumnHeader>
                <Table.ColumnHeader>Status</Table.ColumnHeader>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {sessions.map((s) => (
                <Table.Row key={s.id} cursor="pointer" onClick={() => router.push(`/sessions/${s.id}`)}>
                  <Table.Cell>
                    <NextLink href={`/sessions/${s.id}`} onClick={(e) => e.stopPropagation()}>
                      <Text fontWeight="medium">{s.title}</Text>
                    </NextLink>
                  </Table.Cell>
                  <Table.Cell color="fg.muted">{s.patient?.full_name ?? "—"}</Table.Cell>
                  <Table.Cell color="fg.muted">{formatDateTime(s.created_at)}</Table.Cell>
                  <Table.Cell color="fg.muted" fontVariantNumeric="tabular-nums" hideBelow="lg">
                    {s.duration_seconds ? formatDuration(s.duration_seconds) : "—"}
                  </Table.Cell>
                  <Table.Cell>
                    <Badge size="sm" variant="subtle" colorPalette={STATUS_META[s.status].palette}>
                      {STATUS_META[s.status].label}
                    </Badge>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Surface>
        </>
      )}
      {query && (
        <HStack mt="3">
          <Box asChild textStyle="xs" color="fg.muted">
            <NextLink href="/sessions">Clear search</NextLink>
          </Box>
        </HStack>
      )}
    </Container>
  );
}

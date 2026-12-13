"use client";

import { Badge, Button, Container, EmptyState, HStack, Input, InputGroup, Table, Text, VStack } from "@chakra-ui/react";
import { FlaskConical, Plus, Search, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { Surface } from "@/components/ui/surface";
import { toaster } from "@/components/ui/toaster";
import { ageFromDob, formatDate } from "@/lib/format";
import type { Patient } from "@/lib/types";
import { createSyntheticPatients } from "@/server/actions/patients";
import { PatientFormDialog } from "./PatientFormDialog";

export function PatientsView({ patients, sessionCounts }: { patients: Patient[]; sessionCounts: Record<string, number> }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) => p.full_name.toLowerCase().includes(q) || (p.external_id ?? "").toLowerCase().includes(q),
    );
  }, [patients, query]);

  const seed = async () => {
    setSeeding(true);
    const res = await createSyntheticPatients();
    setSeeding(false);
    if (!res.ok) return toaster.error({ title: "Could not add demo patients", description: res.error });
    router.refresh();
  };

  return (
    <Container maxW="5xl" py={{ base: "6", md: "10" }}>
      <PageHeader
        title="Patients"
        description="People you consult with. Link sessions to a patient to keep their history together."
        actions={
          <HStack>
            <Button size="sm" variant="outline" onClick={seed} loading={seeding}>
              <FlaskConical /> Add synthetic patients
            </Button>
            <Button size="sm" onClick={() => setFormOpen(true)}>
              <Plus /> Add patient
            </Button>
          </HStack>
        }
      />

      <InputGroup startElement={<Search size={16} />} mb="5">
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or record number" bg="bg.panel" />
      </InputGroup>

      {filtered.length === 0 ? (
        <Surface>
          <EmptyState.Root size="sm">
            <EmptyState.Content>
              <EmptyState.Indicator>
                <Users />
              </EmptyState.Indicator>
              <VStack textAlign="center">
                <EmptyState.Title>{patients.length ? "No matching patients" : "No patients yet"}</EmptyState.Title>
                <EmptyState.Description>
                  During development, use synthetic patients rather than real patient data.
                </EmptyState.Description>
              </VStack>
            </EmptyState.Content>
          </EmptyState.Root>
        </Surface>
      ) : (
        <Surface padding="none" overflow="hidden">
          <Table.Root size="sm" interactive>
            <Table.Header>
              <Table.Row bg="bg.subtle">
                <Table.ColumnHeader>Name</Table.ColumnHeader>
                <Table.ColumnHeader>Age</Table.ColumnHeader>
                <Table.ColumnHeader>Sex</Table.ColumnHeader>
                <Table.ColumnHeader>Record #</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="end">Sessions</Table.ColumnHeader>
                <Table.ColumnHeader>Added</Table.ColumnHeader>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {filtered.map((p) => (
                <Table.Row key={p.id} cursor="pointer" onClick={() => router.push(`/patients/${p.id}`)}>
                  <Table.Cell>
                    <HStack gap="2">
                      <Text fontWeight="medium">{p.full_name}</Text>
                      {p.is_synthetic && (
                        <Badge size="xs" variant="subtle" colorPalette="orange">
                          Synthetic
                        </Badge>
                      )}
                    </HStack>
                  </Table.Cell>
                  <Table.Cell color="fg.muted">{ageFromDob(p.date_of_birth) ?? "—"}</Table.Cell>
                  <Table.Cell color="fg.muted" textTransform="capitalize">
                    {p.sex ?? "—"}
                  </Table.Cell>
                  <Table.Cell color="fg.muted">{p.external_id ?? "—"}</Table.Cell>
                  <Table.Cell color="fg.muted" textAlign="end">
                    {sessionCounts[p.id] ?? 0}
                  </Table.Cell>
                  <Table.Cell color="fg.muted">{formatDate(p.created_at)}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Surface>
      )}

      <PatientFormDialog open={formOpen} onOpenChange={setFormOpen} patient={null} onSaved={() => router.refresh()} />
    </Container>
  );
}

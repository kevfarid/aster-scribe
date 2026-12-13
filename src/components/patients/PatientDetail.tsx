"use client";

import { SubmitButton } from "@/components/common/Pending";
import { Badge, Box, Button, Container, DataList, HStack, Stack, Text } from "@chakra-ui/react";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { PageHeader } from "@/components/common/PageHeader";
import { Surface } from "@/components/ui/surface";
import { toaster } from "@/components/ui/toaster";
import { ageFromDob, formatDate, formatDateTime, formatDuration, STATUS_META } from "@/lib/format";
import type { Patient, SessionListItem } from "@/lib/types";
import { deletePatient } from "@/server/actions/patients";
import { createSession } from "@/server/actions/sessions";
import { PatientFormDialog } from "./PatientFormDialog";

export function PatientDetail({ patient, sessions }: { patient: Patient; sessions: SessionListItem[] }) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const age = ageFromDob(patient.date_of_birth);

  return (
    <Container maxW="4xl" py={{ base: "6", md: "10" }}>
      <Button asChild variant="ghost" size="xs" color="fg.muted" mb="4" ms="-2">
        <NextLink href="/patients">
          <ArrowLeft /> Patients
        </NextLink>
      </Button>
      <PageHeader
        title={patient.full_name}
        description={[age !== null ? `${age} years` : null, patient.sex, patient.external_id].filter(Boolean).join(" · ")}
        actions={
          <HStack>
            <Button size="sm" variant="ghost" onClick={() => setDeleteOpen(true)} color="fg.muted">
              <Trash2 />
            </Button>
            <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil /> Edit
            </Button>
            <form action={createSession}>
              <input type="hidden" name="patientId" value={patient.id} />
              <SubmitButton size="sm" loadingText="Creating…">
                <Plus /> New session
              </SubmitButton>
            </form>
          </HStack>
        }
      />

      <Stack gap="6">
        <Surface>
          <DataList.Root orientation="horizontal" size="sm">
            <DataList.Item>
              <DataList.ItemLabel>Date of birth</DataList.ItemLabel>
              <DataList.ItemValue>{patient.date_of_birth ? formatDate(patient.date_of_birth) : "—"}</DataList.ItemValue>
            </DataList.Item>
            <DataList.Item>
              <DataList.ItemLabel>Record number</DataList.ItemLabel>
              <DataList.ItemValue>{patient.external_id ?? "—"}</DataList.ItemValue>
            </DataList.Item>
            <DataList.Item>
              <DataList.ItemLabel>Notes</DataList.ItemLabel>
              <DataList.ItemValue whiteSpace="pre-wrap">{patient.notes || "—"}</DataList.ItemValue>
            </DataList.Item>
            {patient.is_synthetic && (
              <DataList.Item>
                <DataList.ItemLabel>Data</DataList.ItemLabel>
                <DataList.ItemValue>
                  <Badge size="sm" colorPalette="orange" variant="subtle">
                    Synthetic test patient
                  </Badge>
                </DataList.ItemValue>
              </DataList.Item>
            )}
          </DataList.Root>
        </Surface>

        <Stack gap="3">
          <Text fontWeight="semibold">Consultations</Text>
          {sessions.length === 0 ? (
            <Text color="fg.muted" textStyle="sm">
              No sessions with this patient yet.
            </Text>
          ) : (
            <Surface padding="none">
              {sessions.map((s, i) => (
                <Box
                  key={s.id}
                  asChild
                  display="flex"
                  justifyContent="space-between"
                  alignItems="center"
                  px="5"
                  py="3"
                  borderTopWidth={i ? "1px" : "0"}
                  borderColor="border.muted"
                  _hover={{ bg: "bg.subtle" }}
                >
                  <NextLink href={`/sessions/${s.id}`}>
                    <Stack gap="0">
                      <Text fontWeight="medium" textStyle="sm">
                        {s.title}
                      </Text>
                      <Text color="fg.muted" textStyle="xs">
                        {formatDateTime(s.created_at)}
                        {s.duration_seconds ? ` · ${formatDuration(s.duration_seconds)}` : ""}
                      </Text>
                    </Stack>
                    <Badge size="sm" variant="subtle" colorPalette={STATUS_META[s.status].palette}>
                      {STATUS_META[s.status].label}
                    </Badge>
                  </NextLink>
                </Box>
              ))}
            </Surface>
          )}
        </Stack>
      </Stack>

      <PatientFormDialog open={editOpen} onOpenChange={setEditOpen} patient={patient} onSaved={() => router.refresh()} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete patient?"
        description="The patient record is deleted. Their sessions are kept but no longer linked to a patient."
        onConfirm={async () => {
          const res = await deletePatient(patient.id);
          if (!res.ok) return void toaster.error({ title: "Could not delete", description: res.error });
          router.push("/patients");
        }}
      />
    </Container>
  );
}

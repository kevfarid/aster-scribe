"use client";

import { Button, CloseButton, Dialog, Field, Input, NativeSelect, Portal, SimpleGrid, Stack, Textarea } from "@chakra-ui/react";
import { useState } from "react";
import { toaster } from "@/components/ui/toaster";
import type { Patient } from "@/lib/types";
import { savePatient } from "@/server/actions/patients";

export function PatientFormDialog({
  open,
  onOpenChange,
  patient,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patient: Patient | null;
  onSaved?: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const submit = async (form: FormData) => {
    setBusy(true);
    const res = await savePatient(patient?.id ?? null, {
      full_name: String(form.get("full_name") ?? ""),
      date_of_birth: String(form.get("date_of_birth") ?? "") || null,
      sex: (String(form.get("sex") ?? "") || null) as Patient["sex"],
      external_id: String(form.get("external_id") ?? "").trim() || null,
      notes: String(form.get("notes") ?? ""),
    });
    setBusy(false);
    if (!res.ok) return toaster.error({ title: "Could not save patient", description: res.error });
    toaster.success({ title: patient ? "Patient updated" : "Patient added" });
    onOpenChange(false);
    onSaved?.();
  };

  return (
    <Dialog.Root open={open} onOpenChange={(e) => onOpenChange(e.open)} size="md">
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content asChild>
            <form action={submit} key={patient?.id ?? "new"}>
              <Dialog.Header>
                <Dialog.Title>{patient ? "Edit patient" : "Add patient"}</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body>
                <Stack gap="4">
                  <Field.Root required>
                    <Field.Label>Full name</Field.Label>
                    <Input name="full_name" defaultValue={patient?.full_name} size="sm" autoFocus />
                  </Field.Root>
                  <SimpleGrid columns={{ base: 1, sm: 2 }} gap="4">
                    <Field.Root>
                      <Field.Label>Date of birth</Field.Label>
                      <Input name="date_of_birth" type="date" defaultValue={patient?.date_of_birth ?? ""} size="sm" />
                    </Field.Root>
                    <Field.Root>
                      <Field.Label>Sex</Field.Label>
                      <NativeSelect.Root size="sm">
                        <NativeSelect.Field name="sex" defaultValue={patient?.sex ?? ""}>
                          <option value="">Not specified</option>
                          <option value="female">Female</option>
                          <option value="male">Male</option>
                          <option value="other">Other</option>
                          <option value="unknown">Unknown</option>
                        </NativeSelect.Field>
                        <NativeSelect.Indicator />
                      </NativeSelect.Root>
                    </Field.Root>
                  </SimpleGrid>
                  <Field.Root>
                    <Field.Label>Record number</Field.Label>
                    <Input name="external_id" defaultValue={patient?.external_id ?? ""} size="sm" />
                  </Field.Root>
                  <Field.Root>
                    <Field.Label>Notes</Field.Label>
                    <Textarea name="notes" defaultValue={patient?.notes ?? ""} size="sm" autoresize maxH="40" />
                    <Field.HelperText>Private to you. Not sent to the AI when drafting documents.</Field.HelperText>
                  </Field.Root>
                </Stack>
              </Dialog.Body>
              <Dialog.Footer>
                <Dialog.ActionTrigger asChild>
                  <Button variant="outline" size="sm" type="button">
                    Cancel
                  </Button>
                </Dialog.ActionTrigger>
                <Button size="sm" type="submit" loading={busy}>
                  Save
                </Button>
              </Dialog.Footer>
              <Dialog.CloseTrigger asChild>
                <CloseButton size="sm" />
              </Dialog.CloseTrigger>
            </form>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}

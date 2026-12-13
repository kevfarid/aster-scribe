"use client";

import { Button, Menu, Portal, Text } from "@chakra-ui/react";
import { Users } from "lucide-react";
import NextLink from "next/link";
import { PatientAvatar } from "@/components/shell/SessionList";
import type { Patient } from "@/lib/types";

/** Assign (or clear) the session's patient. */
export function PatientPicker({
  patients,
  patient,
  disabled,
  onChange,
  variant = "toolbar",
}: {
  patients: Patient[];
  patient: Patient | null;
  disabled?: boolean;
  onChange: (patientId: string | null) => void;
  variant?: "toolbar" | "row";
}) {
  return (
    <Menu.Root positioning={{ placement: "bottom-start" }}>
      <Menu.Trigger asChild disabled={disabled}>
        <Button
          variant="ghost"
          size="sm"
          px={variant === "row" ? "1.5" : "2"}
          ms={variant === "row" ? "-1.5" : undefined}
          justifyContent="flex-start"
          color={patient ? "fg" : "fg.muted"}
          fontWeight="medium"
          maxW="64"
        >
          <PatientAvatar name={patient?.full_name ?? null} size="xs" />
          <Text truncate>{patient?.full_name ?? "Add patient"}</Text>
        </Button>
      </Menu.Trigger>
      <Portal>
        <Menu.Positioner>
          <Menu.Content minW="60" maxH="80" overflowY="auto">
            <Menu.RadioItemGroup value={patient?.id ?? ""} onValueChange={(e) => onChange(e.value || null)}>
              <Menu.RadioItem value="">
                <Text color="fg.muted">No patient</Text>
                <Menu.ItemIndicator />
              </Menu.RadioItem>
              {patients.map((p) => (
                <Menu.RadioItem key={p.id} value={p.id}>
                  <Text truncate>{p.full_name}</Text>
                  <Menu.ItemIndicator />
                </Menu.RadioItem>
              ))}
            </Menu.RadioItemGroup>
            <Menu.Separator />
            <Menu.Item value="manage" asChild>
              <NextLink href="/patients">
                <Users size={14} /> {patients.length ? "Manage patients" : "Add a patient"}
              </NextLink>
            </Menu.Item>
          </Menu.Content>
        </Menu.Positioner>
      </Portal>
    </Menu.Root>
  );
}

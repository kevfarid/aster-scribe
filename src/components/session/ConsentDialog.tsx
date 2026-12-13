"use client";

import { Button, Checkbox, CloseButton, Dialog, Portal, RadioGroup, Stack, Text } from "@chakra-ui/react";
import { useState } from "react";

export function ConsentDialog({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (method: "verbal" | "written") => Promise<void>;
}) {
  const [method, setMethod] = useState<"verbal" | "written">("verbal");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <Dialog.Root open={open} onOpenChange={(e) => onOpenChange(e.open)} size="md">
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>Patient consent to record</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <Stack gap="4">
                <Text textStyle="sm" color="fg.muted">
                  Before recording, explain to the patient that the consultation audio will be stored privately,
                  transcribed by an automated service, and used to draft clinical notes that you review. They can
                  decline or ask you to stop at any time.
                </Text>
                <RadioGroup.Root
                  size="sm"
                  value={method}
                  onValueChange={(e) => setMethod(e.value as "verbal" | "written")}
                >
                  <Stack gap="2">
                    <Text textStyle="sm" fontWeight="medium">
                      How was consent given?
                    </Text>
                    {(["verbal", "written"] as const).map((m) => (
                      <RadioGroup.Item key={m} value={m}>
                        <RadioGroup.ItemHiddenInput />
                        <RadioGroup.ItemIndicator />
                        <RadioGroup.ItemText textTransform="capitalize">{m}</RadioGroup.ItemText>
                      </RadioGroup.Item>
                    ))}
                  </Stack>
                </RadioGroup.Root>
                <Checkbox.Root checked={confirmed} onCheckedChange={(e) => setConfirmed(!!e.checked)} size="sm">
                  <Checkbox.HiddenInput />
                  <Checkbox.Control />
                  <Checkbox.Label>The patient has consented to this consultation being recorded.</Checkbox.Label>
                </Checkbox.Root>
              </Stack>
            </Dialog.Body>
            <Dialog.Footer>
              <Dialog.ActionTrigger asChild>
                <Button variant="outline" size="sm">
                  Cancel
                </Button>
              </Dialog.ActionTrigger>
              <Button
                size="sm"
                disabled={!confirmed}
                loading={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onConfirm(method);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Confirm and start recording
              </Button>
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}

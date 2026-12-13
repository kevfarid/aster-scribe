"use client";

import { Alert, Button, Checkbox, CloseButton, Dialog, Portal, Stack, Text } from "@chakra-ui/react";
import { useState } from "react";

export function FinalizeDialog({
  open,
  onOpenChange,
  verifyCount,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  verifyCount: number;
  onConfirm: () => Promise<void>;
}) {
  const [reviewed, setReviewed] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(e) => onOpenChange(e.open)}
      onExitComplete={() => setReviewed(false)}
      size="md"
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>Finalize document</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <Stack gap="4">
                <Text textStyle="sm" color="fg.muted">
                  Finalizing records your sign-off and locks the document. You can reopen it later; every change is
                  kept in the version history.
                </Text>
                {verifyCount > 0 && (
                  <Alert.Root status="warning" size="sm">
                    <Alert.Indicator />
                    <Alert.Content>
                      <Alert.Title>
                        {verifyCount} item{verifyCount === 1 ? "" : "s"} still marked [verify]
                      </Alert.Title>
                      <Alert.Description>Resolve or remove these markers before signing off.</Alert.Description>
                    </Alert.Content>
                  </Alert.Root>
                )}
                <Checkbox.Root checked={reviewed} onCheckedChange={(e) => setReviewed(!!e.checked)} size="sm" alignItems="flex-start">
                  <Checkbox.HiddenInput />
                  <Checkbox.Control mt="0.5" />
                  <Checkbox.Label>
                    I have reviewed this AI-assisted document against the consultation and confirm it is accurate and
                    complete.
                  </Checkbox.Label>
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
                disabled={!reviewed}
                loading={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onConfirm();
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Sign off and finalize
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

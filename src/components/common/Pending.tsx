"use client";

import { Box, Button, type ButtonProps, IconButton, type IconButtonProps, Skeleton, Spinner, Stack, type SpinnerProps } from "@chakra-ui/react";
import { useLinkStatus } from "next/link";
import { useFormStatus } from "react-dom";

/** Submit button for server-action forms: shows a spinner while the action runs. */
export function SubmitButton(props: ButtonProps) {
  const { pending } = useFormStatus();
  return <Button type="submit" loading={pending} {...props} />;
}

export function SubmitIconButton(props: IconButtonProps) {
  const { pending } = useFormStatus();
  return <IconButton type="submit" loading={pending} {...props} />;
}

/**
 * Fixed-size spinner that appears while the enclosing <Link> navigation is
 * pending. Always rendered (opacity toggles) so it never shifts layout.
 */
export function LinkSpinner(props: SpinnerProps) {
  const { pending } = useLinkStatus();
  return (
    <Spinner
      size="xs"
      color="brand.fg"
      flexShrink={0}
      opacity={pending ? 1 : 0}
      transition="opacity 0.15s"
      aria-hidden={!pending}
      {...props}
    />
  );
}

/** Thin indeterminate bar, used at the top of a surface while something loads. */
export function ProgressBar({ active = true }: { active?: boolean }) {
  return (
    <Box position="absolute" top="0" insetX="0" h="0.5" overflow="hidden" zIndex="1" opacity={active ? 1 : 0} transition="opacity 0.2s" pointerEvents="none">
      <Box
        h="full"
        w="40%"
        bg="brand.solid"
        rounded="full"
        css={{
          animation: "aster-progress 1.1s ease-in-out infinite",
          "@keyframes aster-progress": {
            "0%": { transform: "translateX(-100%)" },
            "100%": { transform: "translateX(250%)" },
          },
        }}
      />
    </Box>
  );
}

/** Placeholder paragraph lines for text that is about to stream in. */
export function TextSkeleton({ lines = 4 }: { lines?: number }) {
  return (
    <Stack gap="2.5">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} h="3.5" w={i === lines - 1 ? "60%" : `${92 - (i % 3) * 8}%`} rounded="sm" />
      ))}
    </Stack>
  );
}

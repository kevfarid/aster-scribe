"use client";

import { Box, HStack, Text } from "@chakra-ui/react";
import { AudioLines } from "lucide-react";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <HStack gap="2.5">
      <Box
        bg="brand.solid"
        color="brand.contrast"
        rounded="lg"
        boxSize="8"
        display="grid"
        placeItems="center"
        flexShrink={0}
      >
        <AudioLines size={18} strokeWidth={2.25} />
      </Box>
      {!compact && (
        <Text fontWeight="semibold" letterSpacing="-0.01em" textStyle="md">
          Aster{" "}
          <Text as="span" color="fg.muted" fontWeight="normal">
            Scribe
          </Text>
        </Text>
      )}
    </HStack>
  );
}

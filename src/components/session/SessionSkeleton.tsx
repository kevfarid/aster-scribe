"use client";

import { Box, Flex, HStack, Skeleton, Stack } from "@chakra-ui/react";
import { ProgressBar, TextSkeleton } from "@/components/common/Pending";

/** Route-level fallback while a session loads: same frame as the workspace. */
export function SessionSkeleton() {
  return (
    <Flex direction="column" h="full" minH="0" aria-busy aria-label="Loading session">
      <HStack h={{ base: "12", md: "14" }} px="3" gap="3" flexShrink={0}>
        <Skeleton boxSize="6" rounded="full" />
        <Skeleton h="4" w="28" />
        <HStack gap="2" hideBelow="md" ms="4">
          <Skeleton h="8" w="20" rounded="lg" />
          <Skeleton h="8" w="24" rounded="lg" />
          <Skeleton h="8" w="16" rounded="lg" />
        </HStack>
        <Skeleton h="8" w="28" rounded="lg" ms="auto" hideBelow="md" />
      </HStack>
      <Flex flex="1" minH="0" gap="2" pb={{ base: "0", md: "2" }} pe={{ base: "0", md: "2" }}>
        <Box
          flex="1"
          position="relative"
          overflow="hidden"
          bg="bg.panel"
          rounded={{ base: "none", md: "2xl" }}
          borderWidth={{ base: "0", md: "1px" }}
          borderColor="border.muted"
        >
          <ProgressBar />
          <Stack gap="8" maxW="3xl" mx="auto" px={{ base: "4", md: "8" }} py={{ base: "6", md: "10" }}>
            {Array.from({ length: 3 }, (_, i) => (
              <Stack key={i} gap="3">
                <Skeleton h="3" w="24" />
                <TextSkeleton lines={2 + (i % 2)} />
              </Stack>
            ))}
          </Stack>
        </Box>
        <Stack w="300px" gap="2" hideBelow="xl">
          <Skeleton h="72" rounded="2xl" />
          <Skeleton h="32" rounded="2xl" />
        </Stack>
      </Flex>
    </Flex>
  );
}

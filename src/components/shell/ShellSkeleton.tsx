"use client";

import { Box, Center, Flex, Skeleton, Spinner, Stack } from "@chakra-ui/react";

/** Route-level fallback for list pages (sessions, patients, templates). */
export function PageLoading() {
  return (
    <Box maxW="5xl" mx="auto" px={{ base: "4", md: "6" }} py={{ base: "6", md: "10" }} aria-busy aria-label="Loading">
      <Skeleton h="8" w="40" />
      <Skeleton h="4" w={{ base: "64", md: "96" }} mt="3" />
      <Skeleton h="10" mt="6" rounded="lg" />
      <Stack gap="2" mt="5">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} h="12" rounded="lg" />
        ))}
      </Stack>
    </Box>
  );
}

export function CenteredSpinner() {
  return (
    <Center h="full" minH="60vh">
      <Spinner color="fg.subtle" />
    </Center>
  );
}

export function ShellSkeleton() {
  return (
    <Flex h="100dvh" bg={{ base: "bg.panel", md: "bg.sidebar" }}>
      <Stack w="20" align="center" py="3" gap="4" flexShrink={0} hideBelow="md">
        <Skeleton boxSize="8" rounded="lg" />
        <Skeleton boxSize="11" rounded="xl" />
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} boxSize="10" rounded="xl" />
        ))}
      </Stack>
      <Box w="300px" p="3" display={{ base: "none", lg: "block" }} flexShrink={0}>
        <Stack gap="3">
          <Skeleton h="6" w="40" mt="2" />
          <Skeleton h="10" />
          <Stack gap="2" mt="4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} h="12" />
            ))}
          </Stack>
        </Stack>
      </Box>
      <Box flex="1" py={{ base: "0", md: "2" }} pe={{ base: "0", md: "2" }}>
        <Box h="full" bg="bg.panel" rounded={{ base: "none", md: "2xl" }} borderWidth={{ base: "0", md: "1px" }} borderColor="border.muted">
          <CenteredSpinner />
        </Box>
      </Box>
    </Flex>
  );
}

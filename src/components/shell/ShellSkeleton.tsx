"use client";

import { Box, Center, Flex, Skeleton, Spinner, Stack } from "@chakra-ui/react";

export function PageLoading() {
  return (
    <Center h="full" minH="60vh">
      <Spinner color="fg.subtle" />
    </Center>
  );
}

export function ShellSkeleton() {
  return (
    <Flex h="100dvh">
      <Box w="272px" bg="bg.sidebar" borderRightWidth="1px" borderColor="border.muted" p="3" display={{ base: "none", md: "block" }}>
        <Stack gap="3">
          <Skeleton h="8" w="32" />
          <Skeleton h="8" />
          <Skeleton h="8" />
          <Stack gap="2" mt="4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} h="9" />
            ))}
          </Stack>
        </Stack>
      </Box>
      <Box flex="1">
        <PageLoading />
      </Box>
    </Flex>
  );
}

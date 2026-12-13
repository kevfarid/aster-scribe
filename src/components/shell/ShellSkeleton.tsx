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
    <Flex h="100dvh" bg="bg.sidebar">
      <Stack w="20" align="center" py="3" gap="4" flexShrink={0}>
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
      <Box flex="1" py="2" pe="2">
        <Box h="full" bg="bg.panel" rounded="2xl" borderWidth="1px" borderColor="border.muted">
          <PageLoading />
        </Box>
      </Box>
    </Flex>
  );
}

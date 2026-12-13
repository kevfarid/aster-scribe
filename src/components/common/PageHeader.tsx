"use client";

import { Flex, Heading, Stack, Text } from "@chakra-ui/react";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <Flex justify="space-between" align={{ base: "start", md: "center" }} gap="4" wrap="wrap" mb="6">
      <Stack gap="1">
        <Heading size="2xl" letterSpacing="-0.02em" fontWeight="semibold">
          {title}
        </Heading>
        {description && (
          <Text color="fg.muted" textStyle="sm">
            {description}
          </Text>
        )}
      </Stack>
      {actions}
    </Flex>
  );
}

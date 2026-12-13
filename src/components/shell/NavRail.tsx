"use client";

import { SubmitIconButton } from "@/components/common/Pending";
import { Badge, Box, Stack, Text } from "@chakra-ui/react";
import { Plus } from "lucide-react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/common/Logo";
import { Tooltip } from "@/components/ui/tooltip";
import { MOCK_MODE } from "@/lib/env";
import { createSession } from "@/server/actions/sessions";
import { AccountMenu } from "./AccountMenu";
import { isActive, NAV, NavIcon } from "./nav";

/** Narrow app rail (tablet and up): brand, new session, sections and the account menu. */
export function NavRail({ userEmail }: { userEmail: string }) {
  const pathname = usePathname();

  return (
    <Stack as="nav" aria-label="Main" w="20" flexShrink={0} align="center" py="3" gap="4" h="full" hideBelow="md">
      <NextLink href="/sessions" aria-label="Aster Scribe home">
        <Logo compact />
      </NextLink>

      <form action={createSession}>
        <Tooltip content="New session" positioning={{ placement: "right" }}>
          <SubmitIconButton aria-label="New session" size="lg" rounded="xl">
            <Plus />
          </SubmitIconButton>
        </Tooltip>
      </form>

      <Stack gap="2" w="full" px="1.5" mt="1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <NextLink key={href} href={href} aria-current={active ? "page" : undefined}>
              <Stack gap="1" align="center" color={active ? "fg" : "fg.muted"} _hover={{ color: "fg" }} role="group">
                <Box
                  display="grid"
                  placeItems="center"
                  boxSize="10"
                  rounded="xl"
                  bg={active ? "bg.emphasized" : undefined}
                  transition="background 0.15s"
                  _groupHover={{ bg: active ? "bg.emphasized" : "bg.muted" }}
                >
                  <NavIcon icon={Icon} active={active} size={19} />
                </Box>
                <Text textStyle="2xs" fontWeight={active ? "semibold" : "medium"}>
                  {label}
                </Text>
              </Stack>
            </NextLink>
          );
        })}
      </Stack>

      <Stack mt="auto" gap="3" align="center">
        {MOCK_MODE && (
          <Badge size="xs" colorPalette="orange" variant="subtle">
            Demo
          </Badge>
        )}
        <AccountMenu userEmail={userEmail} placement="right-end" />
      </Stack>
    </Stack>
  );
}

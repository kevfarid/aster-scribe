"use client";

import { SubmitIconButton } from "@/components/common/Pending";
import { Box, Grid, Stack, Text } from "@chakra-ui/react";
import { Plus } from "lucide-react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { createSession } from "@/server/actions/sessions";
import { AccountMenu } from "./AccountMenu";
import { isActive, NAV, NavIcon } from "./nav";

/** Bottom tab bar for phones: sections, a central new-session button and the account menu. */
export function MobileNav({ userEmail }: { userEmail: string }) {
  const pathname = usePathname();
  const [sessions, patients, templates, ambient] = NAV;

  const item = ({ href, label, icon: Icon }: (typeof NAV)[number]) => {
    const active = isActive(pathname, href);
    return (
      <NextLink key={href} href={href} aria-current={active ? "page" : undefined}>
        <Stack gap="0.5" align="center" py="1.5" color={active ? "brand.fg" : "fg.muted"}>
          <NavIcon icon={Icon} active={active} size={21} />
          <Text textStyle="2xs" fontWeight={active ? "semibold" : "medium"}>
            {label}
          </Text>
        </Stack>
      </NextLink>
    );
  };

  return (
    <Box
      as="nav"
      aria-label="Main"
      hideFrom="md"
      flexShrink={0}
      bg="bg.panel"
      borderTopWidth="1px"
      borderColor="border.muted"
      pb="env(safe-area-inset-bottom)"
    >
      <Grid templateColumns="repeat(6, 1fr)" alignItems="center" h="16" px="1">
        {item(sessions)}
        {item(patients)}
        <form action={createSession} style={{ display: "grid", placeItems: "center" }}>
          <SubmitIconButton aria-label="New session" size="lg" rounded="full" shadow="md">
            <Plus />
          </SubmitIconButton>
        </form>
        {item(templates)}
        {item(ambient)}
        <Box display="grid" placeItems="center">
          <AccountMenu userEmail={userEmail} placement="top-end" />
        </Box>
      </Grid>
    </Box>
  );
}

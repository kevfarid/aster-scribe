"use client";

import { Avatar, Badge, Box, IconButton, Menu, Portal, Stack, Text } from "@chakra-ui/react";
import { AudioLines, LayoutTemplate, LogOut, Moon, Plus, Sun, Users } from "lucide-react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/common/Logo";
import { useColorMode } from "@/components/ui/color-mode";
import { Tooltip } from "@/components/ui/tooltip";
import { MOCK_MODE } from "@/lib/env";
import { signOut } from "@/server/actions/auth";
import { createSession } from "@/server/actions/sessions";

const NAV = [
  { href: "/sessions", label: "Sessions", icon: AudioLines },
  { href: "/patients", label: "Patients", icon: Users },
  { href: "/templates", label: "Templates", icon: LayoutTemplate },
];

/** Narrow app rail: brand, new session, primary sections and the account menu. */
export function NavRail({ userEmail }: { userEmail: string }) {
  const pathname = usePathname();
  const { colorMode, toggleColorMode } = useColorMode();

  return (
    <Stack as="nav" aria-label="Main" w="20" flexShrink={0} align="center" py="3" gap="4" h="full">
      <NextLink href="/sessions" aria-label="Aster Scribe home">
        <Logo compact />
      </NextLink>

      <form action={createSession}>
        <Tooltip content="New session" positioning={{ placement: "right" }}>
          <IconButton type="submit" aria-label="New session" size="lg" rounded="xl">
            <Plus />
          </IconButton>
        </Tooltip>
      </form>

      <Stack gap="2" w="full" px="1.5" mt="1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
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
                  <Icon size={19} strokeWidth={active ? 2.25 : 1.75} />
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
        <Menu.Root positioning={{ placement: "right-end" }}>
          <Menu.Trigger asChild>
            <IconButton aria-label="Account" variant="ghost" rounded="full" size="md">
              <Avatar.Root size="sm" colorPalette="brand">
                <Avatar.Fallback name={userEmail} />
              </Avatar.Root>
            </IconButton>
          </Menu.Trigger>
          <Portal>
            <Menu.Positioner>
              <Menu.Content minW="56">
                <Box px="2" py="1.5">
                  <Text textStyle="xs" color="fg.muted">
                    Signed in as
                  </Text>
                  <Text textStyle="sm" fontWeight="medium" truncate>
                    {userEmail}
                  </Text>
                </Box>
                <Menu.Separator />
                <Menu.Item value="theme" onClick={toggleColorMode}>
                  {colorMode === "dark" ? <Sun size={14} /> : <Moon size={14} />}
                  {colorMode === "dark" ? "Light mode" : "Dark mode"}
                </Menu.Item>
                <Menu.Item value="signout" onClick={() => void signOut()}>
                  <LogOut size={14} /> Sign out
                </Menu.Item>
              </Menu.Content>
            </Menu.Positioner>
          </Portal>
        </Menu.Root>
      </Stack>
    </Stack>
  );
}

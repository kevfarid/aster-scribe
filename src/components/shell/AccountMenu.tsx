"use client";

import { Avatar, Box, IconButton, Menu, Portal, Text } from "@chakra-ui/react";
import { LogOut, Moon, Sun } from "lucide-react";
import { useColorMode } from "@/components/ui/color-mode";
import { toaster } from "@/components/ui/toaster";
import { signOut } from "@/server/actions/auth";

/** Avatar button with the signed-in email, theme switch and sign out. */
export function AccountMenu({ userEmail, placement }: { userEmail: string; placement: "right-end" | "top-end" }) {
  const { colorMode, toggleColorMode } = useColorMode();
  return (
    <Menu.Root positioning={{ placement }}>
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
            <Menu.Item
              value="signout"
              onClick={() => {
                toaster.create({ type: "loading", title: "Signing out…" });
                void signOut();
              }}
            >
              <LogOut size={14} /> Sign out
            </Menu.Item>
          </Menu.Content>
        </Menu.Positioner>
      </Portal>
    </Menu.Root>
  );
}

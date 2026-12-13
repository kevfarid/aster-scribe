"use client";

import { SubmitButton } from "@/components/common/Pending";
import { Alert, Box, Center, Heading, HStack, Separator, Stack, Text } from "@chakra-ui/react";
import { FlaskConical, ShieldCheck } from "lucide-react";
import { MOCK_MODE } from "@/lib/env";
import { signInDemo } from "@/server/actions/auth";
import { Logo } from "@/components/common/Logo";
import { Surface } from "@/components/ui/surface";
import { LoginForm } from "./LoginForm";

export function LoginView() {
  return (
    <Center minH="100dvh" px="4" bg="bg.canvas">
      <Stack gap="8" w="full" maxW="sm">
        <Stack gap="5" align="center" textAlign="center">
          <Logo />
          <Stack gap="1.5">
            <Heading size="xl" letterSpacing="-0.02em">
              Your clinical documentation workspace
            </Heading>
            <Text color="fg.muted" textStyle="sm">
              Record consultations, review transcripts and draft notes you sign off.
            </Text>
          </Stack>
        </Stack>
        <Surface elevation="raised" padding="lg">
          {MOCK_MODE && (
            <Stack gap="4" mb="6">
              <Alert.Root status="info" size="sm" variant="subtle">
                <Alert.Indicator>
                  <FlaskConical size={16} />
                </Alert.Indicator>
                <Alert.Content>
                  <Alert.Title>Demo mode</Alert.Title>
                  <Alert.Description>
                    No Supabase needed. Data stays on this machine; transcription and AI are simulated unless API keys
                    are set.
                  </Alert.Description>
                </Alert.Content>
              </Alert.Root>
              <form action={signInDemo}>
                <SubmitButton size="lg" w="full" loadingText="Opening demo…">
                  Enter demo workspace
                </SubmitButton>
              </form>
              <HStack gap="3" color="fg.subtle" textStyle="xs">
                <Separator flex="1" />
                <Text flexShrink={0}>or use any email and password</Text>
                <Separator flex="1" />
              </HStack>
            </Stack>
          )}
          <LoginForm />
        </Surface>
        <HStack gap="2" justify="center" color="fg.subtle" textStyle="xs">
          <ShieldCheck size={14} />
          <Box>Development build — use synthetic patient data only.</Box>
        </HStack>
      </Stack>
    </Center>
  );
}

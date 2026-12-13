"use client";

import { Alert, Button, Field, Input, Stack, Tabs } from "@chakra-ui/react";
import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "@/server/actions/auth";

function CredentialsForm({ mode }: { mode: "signin" | "signup" }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "signin" ? signIn : signUp, undefined);
  return (
    <form action={action}>
      <Stack gap="4">
        {state?.error && (
          <Alert.Root status="error" size="sm">
            <Alert.Indicator />
            <Alert.Title>{state.error}</Alert.Title>
          </Alert.Root>
        )}
        {state?.message && (
          <Alert.Root status="info" size="sm">
            <Alert.Indicator />
            <Alert.Title>{state.message}</Alert.Title>
          </Alert.Root>
        )}
        <Field.Root required>
          <Field.Label>Email</Field.Label>
          <Input name="email" type="email" autoComplete="email" placeholder="clinician@clinic.org" />
        </Field.Root>
        <Field.Root required>
          <Field.Label>Password</Field.Label>
          <Input
            name="password"
            type="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            minLength={8}
          />
          {mode === "signup" && <Field.HelperText>At least 8 characters.</Field.HelperText>}
        </Field.Root>
        <Button type="submit" loading={pending} width="full">
          {mode === "signin" ? "Sign in" : "Create account"}
        </Button>
      </Stack>
    </form>
  );
}

export function LoginForm() {
  return (
    <Tabs.Root defaultValue="signin" variant="enclosed" fitted>
      <Tabs.List mb="5">
        <Tabs.Trigger value="signin">Sign in</Tabs.Trigger>
        <Tabs.Trigger value="signup">Create account</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="signin">
        <CredentialsForm mode="signin" />
      </Tabs.Content>
      <Tabs.Content value="signup">
        <CredentialsForm mode="signup" />
      </Tabs.Content>
    </Tabs.Root>
  );
}

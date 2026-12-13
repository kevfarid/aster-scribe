"use client";

import { Alert, Button, Field, Input, Stack } from "@chakra-ui/react";
import { useActionState } from "react";
import { continueWithEmail, type AuthState } from "@/server/actions/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(continueWithEmail, undefined);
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
          <Input name="password" type="password" autoComplete="current-password" minLength={8} />
          <Field.HelperText>New here? Your account is created automatically.</Field.HelperText>
        </Field.Root>
        <Button type="submit" loading={pending} width="full">
          Continue
        </Button>
      </Stack>
    </form>
  );
}

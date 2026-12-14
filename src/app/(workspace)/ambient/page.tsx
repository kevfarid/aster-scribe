import { Alert, Code, Container, Stack, Text } from "@chakra-ui/react";
import { Suspense } from "react";
import { AmbientScribe } from "@/components/ambient/AmbientScribe";
import { PageHeader } from "@/components/common/PageHeader";
import { PageLoading } from "@/components/shell/ShellSkeleton";
import { requireUser } from "@/server/auth";
import { CORTI_CONFIGURED, CORTI_TEMPLATE_ID, listTemplates } from "@/server/services/corti";

export default function AmbientPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Ambient />
    </Suspense>
  );
}

async function Ambient() {
  await requireUser();

  if (!CORTI_CONFIGURED) {
    return (
      <Shell>
        <Alert.Root status="info">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Corti is not configured</Alert.Title>
            <Alert.Description>
              <Stack gap="2" mt="1">
                <Text>Add these to your .env, then restart the dev server:</Text>
                <Code whiteSpace="pre" p="3" rounded="md" display="block">
                  {"CORTI_ENVIRONMENT=us\nCORTI_TENANT=\nCORTI_CLIENT_ID=\nCORTI_CLIENT_SECRET="}
                </Code>
              </Stack>
            </Alert.Description>
          </Alert.Content>
        </Alert.Root>
      </Shell>
    );
  }

  let templates;
  try {
    templates = await listTemplates();
  } catch (err) {
    return (
      <Shell>
        <Alert.Root status="error">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Could not load your Corti templates</Alert.Title>
            <Alert.Description>{err instanceof Error ? err.message : "Unknown error"}</Alert.Description>
          </Alert.Content>
        </Alert.Root>
      </Shell>
    );
  }

  return <AmbientScribe templates={templates} defaultTemplateId={CORTI_TEMPLATE_ID || templates[0]?.id} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <Container maxW="4xl" py={{ base: "6", md: "10" }}>
      <PageHeader
        title="Ambient scribe"
        description="Records the consultation with Corti and writes the note from a Corti template."
      />
      {children}
    </Container>
  );
}

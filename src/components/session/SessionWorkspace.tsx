"use client";

import { Box, Flex, Grid } from "@chakra-ui/react";
import { useState } from "react";
import { DocumentsPanel } from "@/components/documents/DocumentsPanel";
import type { ClinicalDocument, Patient, Recording, Session, Template, Transcript } from "@/lib/types";
import { ScribePanel } from "./ScribePanel";
import { SessionHeader } from "./SessionHeader";

export interface SessionWorkspaceProps {
  userId: string;
  initialSession: Session;
  patients: Patient[];
  initialRecordings: Recording[];
  initialTranscripts: Transcript[];
  initialDocuments: ClinicalDocument[];
  templates: Template[];
}

export function SessionWorkspace(props: SessionWorkspaceProps) {
  const [session, setSession] = useState(props.initialSession);
  const [recordings, setRecordings] = useState(props.initialRecordings);
  const [transcripts, setTranscripts] = useState(props.initialTranscripts);
  const [isRecording, setIsRecording] = useState(false);

  const patient = props.patients.find((p) => p.id === session.patient_id) ?? null;

  return (
    <Flex direction="column" h={{ lg: "100dvh" }} minH="100dvh">
      <SessionHeader
        session={session}
        onSessionChange={setSession}
        patients={props.patients}
        patient={patient}
        locked={isRecording}
      />
      <Grid templateColumns={{ base: "1fr", lg: "minmax(360px, 5fr) 7fr" }} flex="1" minH="0">
        <Box
          borderRightWidth={{ lg: "1px" }}
          borderBottomWidth={{ base: "1px", lg: "0" }}
          borderColor="border.muted"
          bg="bg.panel"
          minH="0"
          overflow={{ lg: "auto" }}
        >
          <ScribePanel
            userId={props.userId}
            session={session}
            onSessionChange={setSession}
            recordings={recordings}
            onRecordingsChange={setRecordings}
            transcripts={transcripts}
            onTranscriptsChange={setTranscripts}
            onRecordingStateChange={setIsRecording}
          />
        </Box>
        <Box minH="0" overflow={{ lg: "auto" }}>
          <DocumentsPanel
            session={session}
            transcripts={transcripts}
            initialDocuments={props.initialDocuments}
            onDocumentGenerated={() => setSession((s) => ({ ...s, status: "documented" }))}
            templates={props.templates}
          />
        </Box>
      </Grid>
    </Flex>
  );
}

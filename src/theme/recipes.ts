import { defineRecipe, defineSlotRecipe } from "@chakra-ui/react";

/** Panel surface used across the workspace (cards, side panels). */
export const surfaceRecipe = defineRecipe({
  className: "surface",
  base: {
    bg: "bg.panel",
    borderWidth: "1px",
    borderColor: "border.muted",
    rounded: "xl",
    position: "relative",
  },
  variants: {
    elevation: {
      flat: {},
      raised: { shadow: "xs" },
    },
    padding: {
      none: { p: "0" },
      sm: { p: "3" },
      md: { p: { base: "4", md: "5" } },
      lg: { p: { base: "5", md: "7" } },
    },
  },
  defaultVariants: { elevation: "flat", padding: "md" },
});

/** One utterance in a diarized transcript. */
export const transcriptSegmentRecipe = defineSlotRecipe({
  className: "transcript-segment",
  slots: ["root", "meta", "speaker", "time", "text"],
  base: {
    root: {
      display: "grid",
      gridTemplateColumns: "3px 1fr",
      columnGap: "3",
      py: "2",
      px: "2",
      rounded: "md",
      transition: "background 0.15s",
      _hover: { bg: "bg.subtle" },
    },
    meta: { display: "flex", alignItems: "baseline", gap: "2", mb: "0.5" },
    speaker: { textStyle: "xs", fontWeight: "semibold", letterSpacing: "0.01em" },
    time: { textStyle: "xs", color: "fg.subtle", fontVariantNumeric: "tabular-nums" },
    text: { textStyle: "sm", color: "fg", lineHeight: "1.6" },
  },
  variants: {
    tone: {
      clinician: {
        root: { _before: { content: '""', bg: "speaker.clinician", rounded: "full" } },
        speaker: { color: "speaker.clinician" },
      },
      patient: {
        root: { _before: { content: '""', bg: "speaker.patient", rounded: "full" } },
        speaker: { color: "speaker.patient" },
      },
      other: {
        root: { _before: { content: '""', bg: "border.emphasized", rounded: "full" } },
        speaker: { color: "fg.muted" },
      },
    },
  },
  defaultVariants: { tone: "other" },
});

/** App-wide tweaks to built-in recipes: calmer radii and weights. */
export const buttonRecipe = defineRecipe({
  base: { fontWeight: "medium", rounded: "lg" },
});

export const badgeRecipe = defineRecipe({
  base: { fontWeight: "medium", rounded: "md" },
});

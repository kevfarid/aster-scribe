/** Dialog.Content props: full-screen sheet on phones, centred card from md (use with size="lg"). */
export const SHEET_ON_PHONES = {
  m: { base: "0", md: "auto" },
  w: { base: "100vw", md: "full" },
  maxW: { base: "100vw", md: "xl" },
  h: { base: "100dvh", md: "auto" },
  maxH: { base: "100dvh", md: "calc(100dvh - 4rem)" },
  rounded: { base: "none", md: "2xl" },
} as const;

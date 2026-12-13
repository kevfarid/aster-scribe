import { createSystem, defaultConfig, defineConfig } from "@chakra-ui/react";
import { badgeRecipe, buttonRecipe, surfaceRecipe, transcriptSegmentRecipe } from "./recipes";

const config = defineConfig({
  globalCss: {
    html: { colorPalette: "brand" },
    body: {
      bg: "bg.canvas",
      color: "fg",
    },
    "::selection": { bg: "brand.subtle" },
  },
  theme: {
    tokens: {
      fonts: {
        heading: { value: "var(--font-sans), ui-sans-serif, system-ui, sans-serif" },
        body: { value: "var(--font-sans), ui-sans-serif, system-ui, sans-serif" },
        mono: { value: "ui-monospace, SFMono-Regular, Menlo, monospace" },
      },
      colors: {
        brand: {
          50: { value: "#f6f3fb" },
          100: { value: "#ece6f6" },
          200: { value: "#d8ccee" },
          300: { value: "#bba6e0" },
          400: { value: "#9a7bcf" },
          500: { value: "#7d57bd" },
          600: { value: "#6842a3" },
          700: { value: "#553585" },
          800: { value: "#432a68" },
          900: { value: "#2f1e4a" },
          950: { value: "#1d122f" },
        },
      },
    },
    semanticTokens: {
      colors: {
        brand: {
          solid: { value: { _light: "{colors.brand.600}", _dark: "{colors.brand.400}" } },
          contrast: { value: { _light: "white", _dark: "{colors.brand.950}" } },
          fg: { value: { _light: "{colors.brand.700}", _dark: "{colors.brand.300}" } },
          muted: { value: { _light: "{colors.brand.100}", _dark: "{colors.brand.900}" } },
          subtle: { value: { _light: "{colors.brand.50}", _dark: "{colors.brand.950}" } },
          emphasized: { value: { _light: "{colors.brand.200}", _dark: "{colors.brand.800}" } },
          focusRing: { value: { _light: "{colors.brand.500}", _dark: "{colors.brand.400}" } },
        },
        bg: {
          canvas: { value: { _light: "#faf9f7", _dark: "#0e0e11" } },
          sidebar: { value: { _light: "#f3f1ee", _dark: "#131317" } },
          panel: { value: { _light: "white", _dark: "#17171b" } },
        },
        speaker: {
          clinician: { value: { _light: "{colors.brand.600}", _dark: "{colors.brand.300}" } },
          patient: { value: { _light: "{colors.teal.600}", _dark: "{colors.teal.300}" } },
        },
      },
    },
    recipes: {
      button: buttonRecipe,
      badge: badgeRecipe,
      surface: surfaceRecipe,
    },
    slotRecipes: {
      transcriptSegment: transcriptSegmentRecipe,
    },
  },
});

export const system = createSystem(defaultConfig, config);

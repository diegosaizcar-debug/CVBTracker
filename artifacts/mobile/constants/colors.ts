export type PaletteId = "cancha" | "oceano" | "coral" | "violeta";
export type ColorMode = "light" | "dark";

export type ColorTokens = {
  text: string;
  tint: string;
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  destructiveForeground: string;
  border: string;
  input: string;
};

type SurfaceColors = Omit<
  ColorTokens,
  | "text"
  | "tint"
  | "cardForeground"
  | "muted"
  | "destructive"
  | "destructiveForeground"
  | "input"
>;

type PalettePair = Record<ColorMode, ColorTokens>;

function createPalettePair(
  light: SurfaceColors,
  dark: SurfaceColors,
): PalettePair {
  const complete = (surface: SurfaceColors, mode: ColorMode): ColorTokens => ({
    ...surface,
    text: surface.foreground,
    tint: surface.accent,
    cardForeground: surface.foreground,
    muted: surface.secondary,
    destructive: mode === "dark" ? "#ff7570" : "#c7434c",
    destructiveForeground: mode === "dark" ? "#281316" : "#ffffff",
    input: surface.border,
  });

  return {
    light: complete(light, "light"),
    dark: complete(dark, "dark"),
  };
}

export const paletteOptions: {
  id: PaletteId;
  label: string;
  description: string;
  swatches: string[];
}[] = [
  {
    id: "cancha",
    label: "Cancha",
    description: "Verde bosque y lima",
    swatches: ["#183b28", "#c6ef42", "#f2f3e9"],
  },
  {
    id: "oceano",
    label: "Océano",
    description: "Azul profundo y turquesa",
    swatches: ["#0e5065", "#67d1e0", "#eff6f8"],
  },
  {
    id: "coral",
    label: "Coral",
    description: "Terracota y coral vivo",
    swatches: ["#78392d", "#ff8b68", "#fbf3ee"],
  },
  {
    id: "violeta",
    label: "Violeta",
    description: "Uva y lavanda",
    swatches: ["#563477", "#b794ee", "#f5f1fa"],
  },
];

const palettes: Record<PaletteId, PalettePair> = {
  cancha: createPalettePair(
    {
      background: "#f2f3e9",
      foreground: "#172019",
      card: "#fffef9",
      primary: "#183b28",
      primaryForeground: "#f8faef",
      secondary: "#e5e9de",
      secondaryForeground: "#38483b",
      mutedForeground: "#667365",
      accent: "#c6ef42",
      accentForeground: "#172019",
      border: "#d6ddcf",
    },
    {
      background: "#0d130f",
      foreground: "#f0f3e9",
      card: "#151d17",
      primary: "#c6ef42",
      primaryForeground: "#172019",
      secondary: "#222c23",
      secondaryForeground: "#dbe5d7",
      mutedForeground: "#a4b09f",
      accent: "#c6ef42",
      accentForeground: "#172019",
      border: "#2b382c",
    },
  ),
  oceano: createPalettePair(
    {
      background: "#eff6f8",
      foreground: "#12232b",
      card: "#ffffff",
      primary: "#0e5065",
      primaryForeground: "#ffffff",
      secondary: "#dceaf0",
      secondaryForeground: "#2b4e5d",
      mutedForeground: "#5d7581",
      accent: "#67d1e0",
      accentForeground: "#092a33",
      border: "#d0e0e6",
    },
    {
      background: "#0c1720",
      foreground: "#eaf6f8",
      card: "#14242e",
      primary: "#62d1e1",
      primaryForeground: "#0a242a",
      secondary: "#1f333f",
      secondaryForeground: "#d4e8ee",
      mutedForeground: "#9bb1ba",
      accent: "#69d4e4",
      accentForeground: "#0a242a",
      border: "#2a414c",
    },
  ),
  coral: createPalettePair(
    {
      background: "#fbf3ee",
      foreground: "#2a1a16",
      card: "#fffaf6",
      primary: "#78392d",
      primaryForeground: "#fffaf6",
      secondary: "#f2e2da",
      secondaryForeground: "#5f4035",
      mutedForeground: "#7d665c",
      accent: "#ff8b68",
      accentForeground: "#38180f",
      border: "#ead6cc",
    },
    {
      background: "#1c1210",
      foreground: "#f8eee8",
      card: "#291c18",
      primary: "#ffa17d",
      primaryForeground: "#2d130c",
      secondary: "#3a2721",
      secondaryForeground: "#f0d9ce",
      mutedForeground: "#c1a294",
      accent: "#ff8b68",
      accentForeground: "#30150e",
      border: "#4a342c",
    },
  ),
  violeta: createPalettePair(
    {
      background: "#f5f1fa",
      foreground: "#21182b",
      card: "#fdfaff",
      primary: "#563477",
      primaryForeground: "#ffffff",
      secondary: "#e9e1f2",
      secondaryForeground: "#49325e",
      mutedForeground: "#74627f",
      accent: "#b794ee",
      accentForeground: "#241735",
      border: "#ddd2e8",
    },
    {
      background: "#15101d",
      foreground: "#f2edf8",
      card: "#21182d",
      primary: "#c6a5f2",
      primaryForeground: "#251738",
      secondary: "#312342",
      secondaryForeground: "#e5d8f5",
      mutedForeground: "#b7a4c9",
      accent: "#bc95ee",
      accentForeground: "#251738",
      border: "#443355",
    },
  ),
};

export function getPalette(paletteId: PaletteId, mode: ColorMode): ColorTokens {
  return palettes[paletteId][mode];
}

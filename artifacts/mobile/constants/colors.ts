/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    text: '#172019',
    tint: '#b8e83e',
    background: '#f2f3e9',
    foreground: '#172019',
    card: '#fffef9',
    cardForeground: '#172019',
    primary: '#183b28',
    primaryForeground: '#f8faef',
    secondary: '#e5e9de',
    secondaryForeground: '#38483b',
    muted: '#e9ece3',
    mutedForeground: '#667365',
    accent: '#c6ef42',
    accentForeground: '#172019',
    destructive: '#c7434c',
    destructiveForeground: '#ffffff',
    border: '#d6ddcf',
    input: '#d6ddcf',
  },
  dark: {
    text: '#f0f3e9',
    tint: '#c6ef42',
    background: '#0d130f',
    foreground: '#f0f3e9',
    card: '#151d17',
    cardForeground: '#f0f3e9',
    primary: '#c6ef42',
    primaryForeground: '#172019',
    secondary: '#222c23',
    secondaryForeground: '#dbe5d7',
    muted: '#1c251e',
    mutedForeground: '#a4b09f',
    accent: '#c6ef42',
    accentForeground: '#172019',
    destructive: '#ff7570',
    destructiveForeground: '#281316',
    border: '#2b382c',
    input: '#2b382c',
  },
  radius: 13,
};

export default colors;

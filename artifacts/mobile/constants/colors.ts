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
    text: '#102a43',
    tint: '#ed694e',
    background: '#f2f6fa',
    foreground: '#102a43',
    card: '#ffffff',
    cardForeground: '#102a43',
    primary: '#123b5d',
    primaryForeground: '#ffffff',
    secondary: '#e7eef4',
    secondaryForeground: '#23445d',
    muted: '#eaf0f5',
    mutedForeground: '#667b8e',
    accent: '#ed694e',
    accentForeground: '#ffffff',
    destructive: '#c7434c',
    destructiveForeground: '#ffffff',
    border: '#d8e2eb',
    input: '#d8e2eb',
  },
  dark: {
    text: '#edf4fa',
    tint: '#ff8b6f',
    background: '#101e2b',
    foreground: '#edf4fa',
    card: '#172a3b',
    cardForeground: '#edf4fa',
    primary: '#80b4d5',
    primaryForeground: '#102a3d',
    secondary: '#21384a',
    secondaryForeground: '#d8e8f3',
    muted: '#203344',
    mutedForeground: '#a3b5c3',
    accent: '#ff8b6f',
    accentForeground: '#2c1b18',
    destructive: '#f2787f',
    destructiveForeground: '#281316',
    border: '#2d4354',
    input: '#2d4354',
  },
  radius: 16,
};

export default colors;

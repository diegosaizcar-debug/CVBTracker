export type PaletteId =
  | 'light'
  | 'dark'
  | 'retro'
  | 'cyberpunk'
  | 'forest'
  | 'high-contrast'
  | 'solarized'
  | 'dracula'
  | 'nord'
  | 'gruvbox'
  | 'catppuccin'
  | 'atardecer'
  | 'oceano'
  | 'sakura'
  | 'matcha'
  | 'ambar'
  | 'artico'
  | 'frutos-rojos'
  | 'desierto'
  | 'menta'
  | 'medianoche'
  | 'lavanda'
  | 'fuego'
  | 'tropical'
  | 'cielo'
  | 'uva'
  | 'cobre'
  | 'limon'
  | 'cherry'
  | 'galaxia'
  | 'piedra';

export type ColorMode = 'light' | 'dark';

export type Palette = {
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
  ring: string;
  tabBar: string;
  tabBarForeground: string;
};
export type ColorTokens = Palette;

type PalettePair = Record<ColorMode, Palette>;

type PaletteSeed = {
  background: string;
  foreground: string;
  primary: string;
  secondary: string;
  accent: string;
};

function createPalettePair(
  light: PaletteSeed,
  dark: PaletteSeed,
): PalettePair {
  const create = (colors: PaletteSeed, isDark: boolean): Palette => ({
    background: colors.background,
    foreground: colors.foreground,
    card: colors.secondary,
    cardForeground: colors.foreground,
    primary: colors.primary,
    primaryForeground: isDark ? colors.background : '#FFFFFF',
    secondary: colors.secondary,
    secondaryForeground: colors.foreground,
    muted: colors.secondary,
    mutedForeground: colors.foreground,
    accent: colors.accent,
    accentForeground: colors.foreground,
    destructive: isDark ? '#F87171' : '#B91C1C',
    destructiveForeground: '#FFFFFF',
    border: colors.secondary,
    input: colors.secondary,
    ring: colors.primary,
    tabBar: colors.secondary,
    tabBarForeground: colors.foreground,
  });

  return {
    light: create(light, false),
    dark: create(dark, true),
  };
}

export const paletteOptions: {
  id: PaletteId;
  label: string;
  description: string;
  swatches: string[];
}[] = [
  {
    id: 'light',
    label: 'Light',
    description: 'Un diseño limpio, claro y minimalista.',
    swatches: ['#FFFFFF', '#27272A', '#E4E4E7'],
  },
  {
    id: 'dark',
    label: 'Dark',
    description: 'Oscuro, elegante y cómodo para la vista.',
    swatches: ['#09090B', '#FAFAFA', '#27272A'],
  },
  {
    id: 'retro',
    label: 'Retro',
    description: 'Tonos crema y azul con aire clásico.',
    swatches: ['#FFFCF0', '#1E3A8A', '#FDE68A'],
  },
  {
    id: 'cyberpunk',
    label: 'Cyberpunk',
    description: 'Neones, cian y energía futurista.',
    swatches: ['#001F20', '#22F0E5', '#4C1D95'],
  },
  {
    id: 'forest',
    label: 'Forest',
    description: 'Verdes naturales inspirados en el bosque.',
    swatches: ['#101D14', '#6DBB78', '#294331'],
  },
  {
    id: 'high-contrast',
    label: 'High Contrast',
    description: 'Contraste marcado y máxima claridad.',
    swatches: ['#000000', '#FFFFFF', '#FFFF00'],
  },
  {
    id: 'solarized',
    label: 'Solarized',
    description: 'Colores suaves inspirados en Solarized.',
    swatches: ['#002B36', '#268BD2', '#B58900'],
  },
  {
    id: 'dracula',
    label: 'Dracula',
    description: 'Morados, rosas y tonos oscuros.',
    swatches: ['#282A36', '#BD93F9', '#FF79C6'],
  },
  {
    id: 'nord',
    label: 'Nord',
    description: 'Azules fríos y tonos nórdicos.',
    swatches: ['#2E3440', '#88C0D0', '#5E81AC'],
  },
  {
    id: 'gruvbox',
    label: 'Gruvbox',
    description: 'Tonos cálidos de inspiración retro.',
    swatches: ['#282828', '#D79921', '#689D6A'],
  },
  {
    id: 'catppuccin',
    label: 'Catppuccin',
    description: 'Pasteles suaves con detalles violetas.',
    swatches: ['#1E1E2E', '#CBA6F7', '#F5C2E7'],
  },
    {
    id: 'atardecer',
    label: 'Atardecer',
    description: 'Corales, naranjas y tonos cálidos.',
    swatches: ['#FF6B6B', '#FF9F43', '#FECF5A', '#6C3483', '#243B55'],
  },
  {
    id: 'oceano',
    label: 'Océano',
    description: 'Azules profundos y verdes marinos.',
    swatches: ['#064E5B', '#0E9AA7', '#3EC1AC', '#B8E8DC', '#F4E7D3'],
  },
  {
    id: 'sakura',
    label: 'Sakura',
    description: 'Rosas suaves y tonos florales.',
    swatches: ['#C06C84', '#F2A7B5', '#F7D6D0', '#FFF1E6', '#6D213C'],
  },
  {
    id: 'matcha',
    label: 'Matcha',
    description: 'Verdes naturales y tonos crema.',
    swatches: ['#234E36', '#5D8C45', '#A8C686', '#DCE8C8', '#F7F3E8'],
  },
  {
    id: 'ambar',
    label: 'Ámbar',
    description: 'Marrones, terracotas y tonos miel.',
    swatches: ['#3B2F2F', '#A44A3F', '#D98E32', '#F2C14E', '#F6E8C3'],
  },
  {
    id: 'artico',
    label: 'Ártico',
    description: 'Azules fríos y blancos de hielo.',
    swatches: ['#263849', '#536B78', '#8FB8C7', '#D6E8ED', '#F5FAFC'],
  },
  {
    id: 'frutos-rojos',
    label: 'Frutos rojos',
    description: 'Frambuesas, ciruelas y rosas.',
    swatches: ['#3B1F3A', '#713B62', '#C44569', '#E78AA5', '#F7D9E2'],
  },
  {
    id: 'desierto',
    label: 'Desierto',
    description: 'Arena, arcilla y tonos tierra.',
    swatches: ['#574236', '#B86B4B', '#D69A73', '#E8C9A6', '#F5EBDD'],
  },
  {
    id: 'menta',
    label: 'Menta',
    description: 'Verdes frescos y tonos suaves.',
    swatches: ['#174A45', '#2F8F83', '#78C6B0', '#C9E9DD', '#F5FBF8'],
  },
  {
    id: 'medianoche',
    label: 'Medianoche',
    description: 'Índigos, violetas y azules eléctricos.',
    swatches: ['#171923', '#343A70', '#536DFE', '#9875E8', '#D7C8FF'],
  },
    {
    id: 'lavanda',
    label: 'Lavanda',
    description: 'Violetas suaves y tonos florales.',
    swatches: ['#392F5A', '#6B5B95', '#A99BC8', '#D8CDE8', '#F5F0FA'],
  },
  {
    id: 'fuego',
    label: 'Fuego',
    description: 'Rojos intensos y naranjas cálidos.',
    swatches: ['#351313', '#8C1C13', '#D93D1A', '#FF792E', '#FFC15E'],
  },
  {
    id: 'tropical',
    label: 'Tropical',
    description: 'Verdes vivos inspirados en la naturaleza.',
    swatches: ['#064E3B', '#059669', '#34D399', '#A7F3D0', '#ECFDF5'],
  },
  {
    id: 'cielo',
    label: 'Cielo',
    description: 'Azules brillantes y tonos celestes.',
    swatches: ['#14213D', '#1D4E89', '#3A86FF', '#90CAF9', '#EAF6FF'],
  },
  {
    id: 'uva',
    label: 'Uva',
    description: 'Morados profundos y violetas suaves.',
    swatches: ['#2D1638', '#54265E', '#814A8B', '#B98BC4', '#F0DDF5'],
  },
  {
    id: 'cobre',
    label: 'Cobre',
    description: 'Marrones cobrizos y tonos cálidos.',
    swatches: ['#38251D', '#75452E', '#A96843', '#D69B6D', '#F1D4B5'],
  },
  {
    id: 'limon',
    label: 'Limón',
    description: 'Verdes lima y amarillos frescos.',
    swatches: ['#344E00', '#668C00', '#A3C900', '#D8EB70', '#F7FFD6'],
  },
  {
    id: 'cherry',
    label: 'Cherry',
    description: 'Rojos cereza y rosas intensos.',
    swatches: ['#390018', '#78002E', '#B0004B', '#E94F8A', '#FFD1E2'],
  },
  {
    id: 'galaxia',
    label: 'Galaxia',
    description: 'Índigos y violetas espaciales.',
    swatches: ['#10102B', '#25245C', '#5146A8', '#9277E8', '#D9CCFF'],
  },
  {
    id: 'piedra',
    label: 'Piedra',
    description: 'Grises modernos y elegantes.',
    swatches: ['#292D32', '#535B62', '#89939B', '#C6CDD2', '#F1F3F4'],
  },
];


const palettes: Record<PaletteId, PalettePair> = {
  light: {
    light: {
      background: '#FFFFFF',
      foreground: '#18181B',
      card: '#FFFFFF',
      cardForeground: '#18181B',
      primary: '#27272A',
      primaryForeground: '#FAFAFA',
      secondary: '#F4F4F5',
      secondaryForeground: '#27272A',
      muted: '#F4F4F5',
      mutedForeground: '#71717A',
      accent: '#F4F4F5',
      accentForeground: '#27272A',
      destructive: '#DC2626',
      destructiveForeground: '#FFFFFF',
      border: '#E4E4E7',
      input: '#E4E4E7',
      ring: '#A1A1AA',
      tabBar: '#FFFFFF',
      tabBarForeground: '#52525B',
    },
    dark: {
      background: '#09090B',
      foreground: '#FAFAFA',
      card: '#18181B',
      cardForeground: '#FAFAFA',
      primary: '#FAFAFA',
      primaryForeground: '#18181B',
      secondary: '#27272A',
      secondaryForeground: '#FAFAFA',
      muted: '#27272A',
      mutedForeground: '#A1A1AA',
      accent: '#27272A',
      accentForeground: '#FAFAFA',
      destructive: '#7F1D1D',
      destructiveForeground: '#FEE2E2',
      border: '#27272A',
      input: '#27272A',
      ring: '#71717A',
      tabBar: '#18181B',
      tabBarForeground: '#D4D4D8',
    },
  },

  dark: {
    light: {
      background: '#F4F4F5',
      foreground: '#18181B',
      card: '#FFFFFF',
      cardForeground: '#18181B',
      primary: '#18181B',
      primaryForeground: '#FFFFFF',
      secondary: '#E4E4E7',
      secondaryForeground: '#27272A',
      muted: '#E4E4E7',
      mutedForeground: '#52525B',
      accent: '#D4D4D8',
      accentForeground: '#18181B',
      destructive: '#B91C1C',
      destructiveForeground: '#FFFFFF',
      border: '#D4D4D8',
      input: '#D4D4D8',
      ring: '#52525B',
      tabBar: '#FFFFFF',
      tabBarForeground: '#27272A',
    },
    dark: {
      background: '#09090B',
      foreground: '#FAFAFA',
      card: '#18181B',
      cardForeground: '#FAFAFA',
      primary: '#E4E4E7',
      primaryForeground: '#18181B',
      secondary: '#27272A',
      secondaryForeground: '#FAFAFA',
      muted: '#27272A',
      mutedForeground: '#A1A1AA',
      accent: '#3F3F46',
      accentForeground: '#FAFAFA',
      destructive: '#991B1B',
      destructiveForeground: '#FEE2E2',
      border: '#3F3F46',
      input: '#3F3F46',
      ring: '#A1A1AA',
      tabBar: '#18181B',
      tabBarForeground: '#E4E4E7',
    },
  },

  retro: {
    light: {
      background: '#FFFCF0',
      foreground: '#172554',
      card: '#FFF8DC',
      cardForeground: '#172554',
      primary: '#1E3A8A',
      primaryForeground: '#FFFFFF',
      secondary: '#F5EBC8',
      secondaryForeground: '#172554',
      muted: '#F5EBC8',
      mutedForeground: '#756B55',
      accent: '#FDE68A',
      accentForeground: '#422006',
      destructive: '#B91C1C',
      destructiveForeground: '#FFFFFF',
      border: '#D6C9A5',
      input: '#D6C9A5',
      ring: '#1E40AF',
      tabBar: '#FFF8DC',
      tabBarForeground: '#172554',
    },
    dark: {
      background: '#191714',
      foreground: '#F5EBC8',
      card: '#29251E',
      cardForeground: '#F5EBC8',
      primary: '#FDE68A',
      primaryForeground: '#422006',
      secondary: '#3D3528',
      secondaryForeground: '#F5EBC8',
      muted: '#3D3528',
      mutedForeground: '#C5B99A',
      accent: '#66552F',
      accentForeground: '#FFF8DC',
      destructive: '#DC6B5E',
      destructiveForeground: '#FFFFFF',
      border: '#514631',
      input: '#514631',
      ring: '#FDE68A',
      tabBar: '#29251E',
      tabBarForeground: '#F5EBC8',
    },
  },

  cyberpunk: {
    light: {
      background: '#E6FFFF',
      foreground: '#073B3B',
      card: '#D1FAFA',
      cardForeground: '#073B3B',
      primary: '#007F86',
      primaryForeground: '#FFFFFF',
      secondary: '#E9D5FF',
      secondaryForeground: '#581C87',
      muted: '#CFFAFE',
      mutedForeground: '#155E75',
      accent: '#FED7AA',
      accentForeground: '#7C2D12',
      destructive: '#BE123C',
      destructiveForeground: '#FFFFFF',
      border: '#67E8F9',
      input: '#67E8F9',
      ring: '#06B6D4',
      tabBar: '#D1FAFA',
      tabBarForeground: '#073B3B',
    },
    dark: {
      background: '#001F20',
      foreground: '#67F8F0',
      card: '#003638',
      cardForeground: '#A5F3FC',
      primary: '#22F0E5',
      primaryForeground: '#002B2B',
      secondary: '#4C1D95',
      secondaryForeground: '#F3E8FF',
      muted: '#164E63',
      mutedForeground: '#A5F3FC',
      accent: '#C2410C',
      accentForeground: '#FFF7ED',
      destructive: '#FB7185',
      destructiveForeground: '#4C0519',
      border: '#087E8B',
      input: '#087E8B',
      ring: '#22F0E5',
      tabBar: '#003638',
      tabBarForeground: '#67F8F0',
    },
  },

  forest: {
    light: {
      background: '#F5FAF5',
      foreground: '#173B25',
      card: '#FFFFFF',
      cardForeground: '#173B25',
      primary: '#26733D',
      primaryForeground: '#FFFFFF',
      secondary: '#E1EFE3',
      secondaryForeground: '#214D2D',
      muted: '#E8F1E8',
      mutedForeground: '#607966',
      accent: '#CDE5CF',
      accentForeground: '#173B25',
      destructive: '#B91C1C',
      destructiveForeground: '#FFFFFF',
      border: '#C9DCCB',
      input: '#C9DCCB',
      ring: '#3D8B50',
      tabBar: '#FFFFFF',
      tabBarForeground: '#214D2D',
    },
    dark: {
      background: '#101D14',
      foreground: '#E0F2E3',
      card: '#1B2B20',
      cardForeground: '#E0F2E3',
      primary: '#6DBB78',
      primaryForeground: '#102316',
      secondary: '#294331',
      secondaryForeground: '#D5EBD8',
      muted: '#294331',
      mutedForeground: '#A1BCA5',
      accent: '#355C3E',
      accentForeground: '#E0F2E3',
      destructive: '#F87171',
      destructiveForeground: '#450A0A',
      border: '#36543D',
      input: '#36543D',
      ring: '#6DBB78',
      tabBar: '#1B2B20',
      tabBarForeground: '#E0F2E3',
    },
  },

  'high-contrast': {
    light: {
      background: '#FFFFFF',
      foreground: '#000000',
      card: '#FFFFFF',
      cardForeground: '#000000',
      primary: '#000000',
      primaryForeground: '#FFFFFF',
      secondary: '#E5E5E5',
      secondaryForeground: '#000000',
      muted: '#EEEEEE',
      mutedForeground: '#333333',
      accent: '#FFFF00',
      accentForeground: '#000000',
      destructive: '#B00020',
      destructiveForeground: '#FFFFFF',
      border: '#000000',
      input: '#000000',
      ring: '#0000CC',
      tabBar: '#FFFFFF',
      tabBarForeground: '#000000',
    },
    dark: {
      background: '#000000',
      foreground: '#FFFFFF',
      card: '#000000',
      cardForeground: '#FFFFFF',
      primary: '#FFFFFF',
      primaryForeground: '#000000',
      secondary: '#262626',
      secondaryForeground: '#FFFFFF',
      muted: '#1A1A1A',
      mutedForeground: '#E5E5E5',
      accent: '#FFFF00',
      accentForeground: '#000000',
      destructive: '#FF6666',
      destructiveForeground: '#000000',
      border: '#FFFFFF',
      input: '#FFFFFF',
      ring: '#00FFFF',
      tabBar: '#000000',
      tabBarForeground: '#FFFFFF',
    },
  },

  solarized: {
    light: {
      background: '#FDF6E3',
      foreground: '#657B83',
      card: '#EEE8D5',
      cardForeground: '#586E75',
      primary: '#268BD2',
      primaryForeground: '#FFFFFF',
      secondary: '#EEE8D5',
      secondaryForeground: '#586E75',
      muted: '#EEE8D5',
      mutedForeground: '#839496',
      accent: '#B58900',
      accentForeground: '#FFFFFF',
      destructive: '#DC322F',
      destructiveForeground: '#FFFFFF',
      border: '#D6CEB8',
      input: '#D6CEB8',
      ring: '#268BD2',
      tabBar: '#EEE8D5',
      tabBarForeground: '#586E75',
    },
    dark: {
      background: '#002B36',
      foreground: '#839496',
      card: '#073642',
      cardForeground: '#93A1A1',
      primary: '#268BD2',
      primaryForeground: '#FFFFFF',
      secondary: '#073642',
      secondaryForeground: '#93A1A1',
      muted: '#073642',
      mutedForeground: '#839496',
      accent: '#B58900',
      accentForeground: '#002B36',
      destructive: '#DC322F',
      destructiveForeground: '#FFFFFF',
      border: '#164A55',
      input: '#164A55',
      ring: '#2AA198',
      tabBar: '#073642',
      tabBarForeground: '#93A1A1',
    },
  },

  dracula: {
    light: {
      background: '#F8F7FC',
      foreground: '#282A36',
      card: '#FFFFFF',
      cardForeground: '#282A36',
      primary: '#6C5CE7',
      primaryForeground: '#FFFFFF',
      secondary: '#EAE7FA',
      secondaryForeground: '#44475A',
      muted: '#F0EFF7',
      mutedForeground: '#6272A4',
      accent: '#FF79C6',
      accentForeground: '#282A36',
      destructive: '#FF5555',
      destructiveForeground: '#FFFFFF',
      border: '#D8D5E8',
      input: '#D8D5E8',
      ring: '#BD93F9',
      tabBar: '#FFFFFF',
      tabBarForeground: '#44475A',
    },
    dark: {
      background: '#282A36',
      foreground: '#F8F8F2',
      card: '#343746',
      cardForeground: '#F8F8F2',
      primary: '#BD93F9',
      primaryForeground: '#282A36',
      secondary: '#44475A',
      secondaryForeground: '#F8F8F2',
      muted: '#44475A',
      mutedForeground: '#BFC3D5',
      accent: '#FF79C6',
      accentForeground: '#282A36',
      destructive: '#FF5555',
      destructiveForeground: '#FFFFFF',
      border: '#51546A',
      input: '#51546A',
      ring: '#8BE9FD',
      tabBar: '#343746',
      tabBarForeground: '#F8F8F2',
    },
  },

  nord: {
    light: {
      background: '#ECEFF4',
      foreground: '#2E3440',
      card: '#FFFFFF',
      cardForeground: '#2E3440',
      primary: '#5E81AC',
      primaryForeground: '#FFFFFF',
      secondary: '#E5E9F0',
      secondaryForeground: '#3B4252',
      muted: '#E5E9F0',
      mutedForeground: '#616E88',
      accent: '#88C0D0',
      accentForeground: '#2E3440',
      destructive: '#BF616A',
      destructiveForeground: '#FFFFFF',
      border: '#D8DEE9',
      input: '#D8DEE9',
      ring: '#5E81AC',
      tabBar: '#FFFFFF',
      tabBarForeground: '#3B4252',
    },
    dark: {
      background: '#2E3440',
      foreground: '#ECEFF4',
      card: '#3B4252',
      cardForeground: '#ECEFF4',
      primary: '#88C0D0',
      primaryForeground: '#2E3440',
      secondary: '#434C5E',
      secondaryForeground: '#ECEFF4',
      muted: '#434C5E',
      mutedForeground: '#D8DEE9',
      accent: '#81A1C1',
      accentForeground: '#2E3440',
      destructive: '#BF616A',
      destructiveForeground: '#FFFFFF',
      border: '#4C566A',
      input: '#4C566A',
      ring: '#88C0D0',
      tabBar: '#3B4252',
      tabBarForeground: '#ECEFF4',
    },
  },

  gruvbox: {
    light: {
      background: '#FBF1C7',
      foreground: '#3C3836',
      card: '#F2E5BC',
      cardForeground: '#3C3836',
      primary: '#B57614',
      primaryForeground: '#FFFFFF',
      secondary: '#EBDBB2',
      secondaryForeground: '#3C3836',
      muted: '#EBDBB2',
      mutedForeground: '#7C6F64',
      accent: '#689D6A',
      accentForeground: '#FFFFFF',
      destructive: '#CC241D',
      destructiveForeground: '#FFFFFF',
      border: '#D5C4A1',
      input: '#D5C4A1',
      ring: '#D79921',
      tabBar: '#F2E5BC',
      tabBarForeground: '#3C3836',
    },
    dark: {
      background: '#282828',
      foreground: '#EBDBB2',
      card: '#3C3836',
      cardForeground: '#EBDBB2',
      primary: '#D79921',
      primaryForeground: '#282828',
      secondary: '#504945',
      secondaryForeground: '#EBDBB2',
      muted: '#504945',
      mutedForeground: '#BDAE93',
      accent: '#689D6A',
      accentForeground: '#282828',
      destructive: '#FB4934',
      destructiveForeground: '#282828',
      border: '#665C54',
      input: '#665C54',
      ring: '#FABD2F',
      tabBar: '#3C3836',
      tabBarForeground: '#EBDBB2',
    },
  },

  catppuccin: {
    light: {
      background: '#EFF1F5',
      foreground: '#4C4F69',
      card: '#FFFFFF',
      cardForeground: '#4C4F69',
      primary: '#8839EF',
      primaryForeground: '#FFFFFF',
      secondary: '#E6E9EF',
      secondaryForeground: '#4C4F69',
      muted: '#E6E9EF',
      mutedForeground: '#6C6F85',
      accent: '#EA76CB',
      accentForeground: '#4C4F69',
      destructive: '#D20F39',
      destructiveForeground: '#FFFFFF',
      border: '#CCD0DA',
      input: '#CCD0DA',
      ring: '#8839EF',
      tabBar: '#FFFFFF',
      tabBarForeground: '#4C4F69',
    },
    dark: {
      background: '#1E1E2E',
      foreground: '#CDD6F4',
      card: '#313244',
      cardForeground: '#CDD6F4',
      primary: '#CBA6F7',
      primaryForeground: '#1E1E2E',
      secondary: '#45475A',
      secondaryForeground: '#CDD6F4',
      muted: '#45475A',
      mutedForeground: '#A6ADC8',
      accent: '#F5C2E7',
      accentForeground: '#1E1E2E',
      destructive: '#F38BA8',
      destructiveForeground: '#1E1E2E',
      border: '#585B70',
      input: '#585B70',
      ring: '#CBA6F7',
            tabBar: '#313244',
      tabBarForeground: '#CDD6F4',
    },
  },

  atardecer: createPalettePair(
    {
      background: '#FFF1E8',
      foreground: '#243B55',
      primary: '#FF6B6B',
      secondary: '#FECF5A',
      accent: '#6C3483',
    },
    {
      background: '#243B55',
      foreground: '#FFF1E8',
      primary: '#FF9F43',
      secondary: '#6C3483',
      accent: '#FF6B6B',
    },
  ),

  oceano: createPalettePair(
    {
      background: '#F4E7D3',
      foreground: '#064E5B',
      primary: '#0E9AA7',
      secondary: '#B8E8DC',
      accent: '#3EC1AC',
    },
    {
      background: '#064E5B',
      foreground: '#F4E7D3',
      primary: '#3EC1AC',
      secondary: '#0E9AA7',
      accent: '#B8E8DC',
    },
  ),

  sakura: createPalettePair(
    {
      background: '#FFF1E6',
      foreground: '#6D213C',
      primary: '#C06C84',
      secondary: '#F7D6D0',
      accent: '#F2A7B5',
    },
    {
      background: '#3B1729',
      foreground: '#FFF1E6',
      primary: '#F2A7B5',
      secondary: '#6D213C',
      accent: '#C06C84',
    },
  ),

  matcha: createPalettePair(
    {
      background: '#F7F3E8',
      foreground: '#234E36',
      primary: '#5D8C45',
      secondary: '#DCE8C8',
      accent: '#A8C686',
    },
    {
      background: '#172D20',
      foreground: '#F7F3E8',
      primary: '#A8C686',
      secondary: '#234E36',
      accent: '#5D8C45',
    },
  ),

  ambar: createPalettePair(
    {
      background: '#F6E8C3',
      foreground: '#3B2F2F',
      primary: '#A44A3F',
      secondary: '#E8C9A6',
      accent: '#D98E32',
    },
    {
      background: '#3B2F2F',
      foreground: '#F6E8C3',
      primary: '#F2C14E',
      secondary: '#574236',
      accent: '#D98E32',
    },
  ),

  artico: createPalettePair(
    {
      background: '#F5FAFC',
      foreground: '#263849',
      primary: '#536B78',
      secondary: '#D6E8ED',
      accent: '#8FB8C7',
    },
    {
      background: '#263849',
      foreground: '#F5FAFC',
      primary: '#8FB8C7',
      secondary: '#536B78',
      accent: '#D6E8ED',
    },
  ),

  'frutos-rojos': createPalettePair(
    {
      background: '#F7D9E2',
      foreground: '#3B1F3A',
      primary: '#C44569',
      secondary: '#E78AA5',
      accent: '#713B62',
    },
    {
      background: '#3B1F3A',
      foreground: '#F7D9E2',
      primary: '#E78AA5',
      secondary: '#713B62',
      accent: '#C44569',
    },
  ),

  desierto: createPalettePair(
    {
      background: '#F5EBDD',
      foreground: '#574236',
      primary: '#B86B4B',
      secondary: '#E8C9A6',
      accent: '#D69A73',
    },
    {
      background: '#574236',
      foreground: '#F5EBDD',
      primary: '#D69A73',
      secondary: '#B86B4B',
      accent: '#E8C9A6',
    },
  ),

  menta: createPalettePair(
    {
      background: '#F5FBF8',
      foreground: '#174A45',
      primary: '#2F8F83',
      secondary: '#C9E9DD',
      accent: '#78C6B0',
    },
    {
      background: '#174A45',
      foreground: '#F5FBF8',
      primary: '#78C6B0',
      secondary: '#2F8F83',
      accent: '#C9E9DD',
    },
  ),

    medianoche: createPalettePair(
    {
      background: '#F0ECFF',
      foreground: '#171923',
      primary: '#536DFE',
      secondary: '#D7C8FF',
      accent: '#9875E8',
    },
    {
      background: '#171923',
      foreground: '#F0ECFF',
      primary: '#9875E8',
      secondary: '#343A70',
      accent: '#536DFE',
    },
  ),
      lavanda: createPalettePair(
    {
      background: '#F5F0FA',
      foreground: '#392F5A',
      primary: '#6B5B95',
      secondary: '#D8CDE8',
      accent: '#A99BC8',
    },
    {
      background: '#241D38',
      foreground: '#F5F0FA',
      primary: '#A99BC8',
      secondary: '#392F5A',
      accent: '#D8CDE8',
    },
  ),

  fuego: createPalettePair(
    {
      background: '#FFF1E5',
      foreground: '#351313',
      primary: '#D93D1A',
      secondary: '#FFC15E',
      accent: '#FF792E',
    },
    {
      background: '#351313',
      foreground: '#FFF1E5',
      primary: '#FF792E',
      secondary: '#8C1C13',
      accent: '#FFC15E',
    },
  ),

  tropical: createPalettePair(
    {
      background: '#ECFDF5',
      foreground: '#064E3B',
      primary: '#059669',
      secondary: '#A7F3D0',
      accent: '#34D399',
    },
    {
      background: '#064E3B',
      foreground: '#ECFDF5',
      primary: '#34D399',
      secondary: '#059669',
      accent: '#A7F3D0',
    },
  ),

  cielo: createPalettePair(
    {
      background: '#EAF6FF',
      foreground: '#14213D',
      primary: '#1D4E89',
      secondary: '#90CAF9',
      accent: '#3A86FF',
    },
    {
      background: '#14213D',
      foreground: '#EAF6FF',
      primary: '#90CAF9',
      secondary: '#1D4E89',
      accent: '#3A86FF',
    },
  ),

  uva: createPalettePair(
    {
      background: '#F0DDF5',
      foreground: '#2D1638',
      primary: '#814A8B',
      secondary: '#B98BC4',
      accent: '#54265E',
    },
    {
      background: '#2D1638',
      foreground: '#F0DDF5',
      primary: '#B98BC4',
      secondary: '#54265E',
      accent: '#814A8B',
    },
  ),

  cobre: createPalettePair(
    {
      background: '#F1D4B5',
      foreground: '#38251D',
      primary: '#A96843',
      secondary: '#D69B6D',
      accent: '#75452E',
    },
    {
      background: '#38251D',
      foreground: '#F1D4B5',
      primary: '#D69B6D',
      secondary: '#75452E',
      accent: '#A96843',
    },
  ),

  limon: createPalettePair(
    {
      background: '#F7FFD6',
      foreground: '#344E00',
      primary: '#668C00',
      secondary: '#D8EB70',
      accent: '#A3C900',
    },
    {
      background: '#344E00',
      foreground: '#F7FFD6',
      primary: '#A3C900',
      secondary: '#668C00',
      accent: '#D8EB70',
    },
  ),

  cherry: createPalettePair(
    {
      background: '#FFD1E2',
      foreground: '#390018',
      primary: '#B0004B',
      secondary: '#E94F8A',
      accent: '#78002E',
    },
    {
      background: '#390018',
      foreground: '#FFD1E2',
      primary: '#E94F8A',
      secondary: '#78002E',
      accent: '#B0004B',
    },
  ),

  galaxia: createPalettePair(
    {
      background: '#D9CCFF',
      foreground: '#10102B',
      primary: '#5146A8',
      secondary: '#9277E8',
      accent: '#25245C',
    },
    {
      background: '#10102B',
      foreground: '#D9CCFF',
      primary: '#9277E8',
      secondary: '#25245C',
      accent: '#5146A8',
    },
  ),

   piedra: createPalettePair(
    {
      background: '#F1F3F4',
      foreground: '#292D32',
      primary: '#535B62',
      secondary: '#C6CDD2',
      accent: '#89939B',
    },
    {
      background: '#292D32',
      foreground: '#F1F3F4',
      primary: '#C6CDD2',
      secondary: '#535B62',
      accent: '#89939B',
    },
  ),
};


const legacyPaletteIds: Record<string, PaletteId> = {
  cancha: 'light',
  coral: 'catppuccin',
  violeta: 'dracula',
};

export function getPalette(
  paletteId: PaletteId,
  mode: ColorMode = 'light',
): Palette {
  const requestedId = String(paletteId);

  const resolvedId = Object.prototype.hasOwnProperty.call(
    palettes,
    requestedId,
  )
    ? (requestedId as PaletteId)
    : legacyPaletteIds[requestedId] ?? 'light';

  return palettes[resolvedId][mode];
}
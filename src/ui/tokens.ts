// Design tokens of the 2024 PRA design system (NL Design System based), values copied
// exactly from proprietary/design-tokens (Tokens Studio export of the PRA style library).
// Where the July 2024 Figma frames deviate from the token defaults, the Figma value is
// used and marked "Figma". Token values are facts, not assets, so they live in the repo.

export const color = {
  // pra.color.primary: navy, headings and the Figma primary button
  primary100: '#E7E9EC',
  primary200: '#CFD4DA',
  primary300: '#9EA9B5',
  primary400: '#6E7D8F',
  primary500: '#253D58',
  primary600: '#0D2745',
  primary700: '#0A1F37',
  // pra.color.secondary: the PRA blue-violet (selected tab, tabs, intro background)
  secondary100: '#EBEBFD',
  secondary200: '#D7D7FC',
  secondary300: '#AFAFF8',
  secondary400: '#8787F5',
  secondary500: '#5F5FF1',
  secondary600: '#3737EE',
  secondary700: '#3232D6',
  secondary800: '#2727A7',
  secondary900: '#1C1C77',
  // pra.color.tertiary: orange accent
  tertiary100: '#FFF4E7',
  tertiary200: '#FFE9D0',
  tertiary600: '#FF9213',
  tertiary700: '#CC750F',
  // pra.color.accent
  blue100: '#F2F8FF',
  blue200: '#E4F1FF',
  blue300: '#C9E3FF',
  blue600: '#79B9FF',
  blue800: '#496F99',
  green100: '#EFFAF7',
  green700: '#4EA38A',
  // pra.color.semantic
  warning: '#FFF4DB',
  error: '#F9DFDD',
  information: '#D9EBF7',
  completed: '#E1EDDB',
  // voorbeeld.color (NLDS example palette) used by common tokens
  white: '#FFFFFF',
  gray50: '#F9F9FA',
  gray100: '#F2F4F6',
  gray200: '#E4E7EC',
  gray500: '#7A8AA0',
  gray600: '#5B6E8A',
  gray900: '#0A2750',
  gray950: '#001737',
  violet700: '#5315F6',
  red600: '#D2262E',
  green600: '#167E33',
  yellow200: '#FFE76B',
} as const;

/** Semantic roles. Components use these, never raw palette values. */
export const role = {
  /** Page background. Figma final: a very light blue-white (Storybook used #F0F2F6). */
  page: '#F8FAFE',
  surface: color.white,
  heading: color.primary600,
  text: color.gray900,
  textSubtle: color.gray600,
  border: color.gray200,
  formBorder: color.gray500,
  placeholder: color.gray600,
  /** Figma final: primary buttons and text links are navy (the token default was violet). */
  action: color.primary600,
  actionPressed: color.primary700,
  /** Brand accent: selected tab, organisation label, "Gegevens bewerken" links. */
  accent: color.secondary600,
  accentSoft: color.secondary200,
  iconCircle: color.blue100,
  attention: color.tertiary600,
  newsCard: color.tertiary200,
  focus: color.yellow200,
  danger: color.red600,
  success: color.green600,
  /** The check-result colours of the 2024 regulation cards. */
  statusGreen: color.green700,
  statusOrange: color.tertiary600,
  statusRed: color.red600,
} as const;

/** voorbeeld.space (px). Names kept from the NLDS token set. */
export const space = {
  flea: 2,
  ant: 4,
  beetle: 8,
  snail: 12,
  mouse: 16,
  rat: 20,
  rabbit: 24,
  cat: 32,
  dog: 48,
  pig: 64,
} as const;

export const layout = {
  /** Page side padding (GridLayoutCell paddingInline). */
  gutter: 20,
  /** Grid gap between page blocks. */
  gap: 16,
  headerHeight: 44,
  tabBarHeight: 64,
  minTouch: 44,
} as const;

export const radius = {
  sm: 4,
  button: 8,
  contentArea: 8,
  lg: 16,
  card: 20,
  input: 20,
  bubble: 30,
  round: 999,
} as const;

export const shadow = {
  /** Card: 0 -4px 20px #4459851a */
  card: {
    shadowColor: '#445985',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -4 },
    elevation: 4,
  },
  /** Navigation bar: 0 40px 80px rgba(0,0,0,.06), reduced to what a native tab bar can show. */
  tabBar: {
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -8 },
    elevation: 8,
  },
} as const;

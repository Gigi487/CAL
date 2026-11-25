import { Easing } from 'react-native-reanimated';

/**
 * "Dispensa" — the visual system.
 * Ground: dark aubergine. Macro colours come from the staples that carry them:
 * bresaola (protein), semola (carbohydrate, also the primary accent), olio (fat);
 * acqua for water. One reversed "plate" per screen carries the figure that matters.
 */

export interface Palette {
  ground: string;
  surface1: string;
  surface2: string;
  surface3: string;
  line: string;
  lineSoft: string;
  ink: string;
  ink2: string;
  ink3: string;
  semola: string;
  semolaText: string;
  olio: string;
  bresaola: string;
  acqua: string;
  onAccent: string;
  accentSoft: string;
  error: string;
  errorSoft: string;
  warning: string;
  warningSoft: string;
  plateBg: string;
  plateInk: string;
  plateInk2: string;
  plateLine: string;
  scrim: string;
  navBar: string;
  navIndicator: string;
  skeleton: string;
  skeletonHighlight: string;
}

export const dark: Palette = {
  ground: '#141017',
  surface1: '#1C1720',
  surface2: '#26202B',
  surface3: '#302935',
  line: '#3A3240',
  lineSoft: '#241E28',
  ink: '#F4EFE7',
  ink2: '#B9AFBD',
  ink3: '#978C9C',
  semola: '#E9B949',
  semolaText: '#E9B949',
  olio: '#9DB24C',
  bresaola: '#E0677C',
  acqua: '#6BB8E8',
  onAccent: '#141017',
  accentSoft: '#3A3022',
  error: '#FF7A59',
  errorSoft: '#3D1F1A',
  warning: '#F0A04B',
  warningSoft: '#3A2A18',
  plateBg: '#F4EFE7',
  plateInk: '#141017',
  plateInk2: '#5C5161',
  plateLine: '#DDD3C8',
  scrim: 'rgba(8,6,10,0.62)',
  navBar: '#1C1720',
  navIndicator: '#3A3022',
  skeleton: '#221C26',
  skeletonHighlight: '#2E2733',
};

export const light: Palette = {
  ground: '#F6F1EA',
  surface1: '#FFFDF9',
  surface2: '#EEE7DE',
  surface3: '#E4DBD0',
  line: '#D8CEC2',
  lineSoft: '#E9E1D7',
  ink: '#1C1620',
  ink2: '#574D5C',
  ink3: '#6E6473',
  semola: '#E0A62E',
  semolaText: '#8A5F0B',
  olio: '#7E9A2C',
  bresaola: '#D2566F',
  acqua: '#3D93CC',
  onAccent: '#1C1620',
  accentSoft: '#F5E4BC',
  error: '#C2412A',
  errorSoft: '#F8DED6',
  warning: '#A85E0C',
  warningSoft: '#F7E3C9',
  plateBg: '#1C1620',
  plateInk: '#F6F1EA',
  plateInk2: '#B9AFBD',
  plateLine: '#3A3240',
  scrim: 'rgba(28,22,32,0.45)',
  navBar: '#FFFDF9',
  navIndicator: '#F5E4BC',
  skeleton: '#ECE4DA',
  skeletonHighlight: '#F6F0E8',
};

export const fonts = {
  regular: 'Archivo_400Regular',
  medium: 'Archivo_500Medium',
  semibold: 'Archivo_600SemiBold',
  bold: 'Archivo_700Bold',
  extrabold: 'Archivo_800ExtraBold',
} as const;

/** One family; rank comes from weight and size steps (ratio ~1.18). Sizes in sp. */
export const type = {
  display: { fontFamily: fonts.extrabold, fontSize: 64, lineHeight: 64, letterSpacing: -2.4 },
  numeral: { fontFamily: fonts.bold, fontSize: 34, lineHeight: 38, letterSpacing: -1 },
  headline: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.5 },
  titleLarge: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  title: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.1 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, letterSpacing: 0 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21, letterSpacing: 0 },
  bodySmall: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 16, letterSpacing: 0.1 },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.1 },
} as const;
export type TypeVariant = keyof typeof type;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, gutter: 20 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 } as const;

/** Material-style durations; one easing curve for state changes. */
export const motion = {
  fast: 150,
  base: 200,
  slow: 250,
  easeOut: Easing.bezier(0.2, 0, 0, 1),
  /** The jar pour: settles with one soft overshoot. */
  pour: { damping: 17, stiffness: 150, mass: 1 },
  press: { damping: 22, stiffness: 420, mass: 0.6 },
} as const;

export const touch = { min: 48 } as const;

/** Height of the Material navigation bar (without the system inset). */
export const NAV_HEIGHT = 80;

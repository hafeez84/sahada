import type { TextStyle } from 'react-native';

// The ONLY place colors, fonts, sizes and radii are defined. See docs/DESIGN.md §1.
export const colors = {
  bg: '#0D0D0F',
  surface: '#17171B',
  surface2: '#202026',
  sheet: '#141418',
  tabBar: '#111114',
  border: '#2A2A31',
  borderStrong: '#3A3A42',
  radioOff: '#4A4A52',
  divider: '#222228',
  text: '#F4F3F0',
  textMuted: '#A3A2A8',
  textFaint: '#2A2A31', // decorative text behind sheets only
  accent: '#FF5733',
  onAccent: '#0D0D0F',
  success: '#3DDC97',
  successBg: '#13201A',
  overlay: 'rgba(0,0,0,0.55)',
  avatarA: '#2A2A31',
  avatarB: '#34343C',
  mapBg: '#111115',
  mapBlock: '#18181E',
  mapRoad: '#1F1F26',
  mapPark: '#13201A',
  mapWater: '#13202C',
  pitchLine: '#1E1E25',
  turfA: '#0E1210',
  turfB: '#121814',
  turfLine: '#1C261F',
  qrLight: '#F4F3F0',
  qrDark: '#0D0D0F',
} as const;

export const fonts = {
  display: 'BarlowCondensed_700Bold',
  displaySemi: 'BarlowCondensed_600SemiBold',
  body: 'Barlow_400Regular',
  bodyMedium: 'Barlow_500Medium',
  bodySemi: 'Barlow_600SemiBold',
  bodyBold: 'Barlow_700Bold',
} as const;

export const type = {
  hero: { fontFamily: fonts.display, fontSize: 50, lineHeight: 52, textTransform: 'uppercase', color: colors.text },
  h1: { fontFamily: fonts.display, fontSize: 36, lineHeight: 38, textTransform: 'uppercase', color: colors.text },
  h1Sm: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, textTransform: 'uppercase', color: colors.text },
  cardTime: { fontFamily: fonts.display, fontSize: 26, lineHeight: 28, textTransform: 'uppercase', color: colors.text },
  bigNumber: { fontFamily: fonts.display, fontSize: 52, lineHeight: 54, color: colors.accent },
  countdown: { fontFamily: fonts.display, fontSize: 48, lineHeight: 50, color: colors.text },
  price: { fontFamily: fonts.display, fontSize: 24, lineHeight: 26, color: colors.text },
  priceLg: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, color: colors.text },
  title: { fontFamily: fonts.bodyBold, fontSize: 17, lineHeight: 22, color: colors.text },
  titleLg: { fontFamily: fonts.bodyBold, fontSize: 22, lineHeight: 28, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.text },
  bodySemi: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 20, color: colors.text },
  bodyBold: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 20, color: colors.text },
  muted: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.textMuted },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  smallBold: { fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 18, color: colors.text },
  label: { fontFamily: fonts.bodyBold, fontSize: 12, lineHeight: 16, letterSpacing: 1, textTransform: 'uppercase', color: colors.textMuted },
  tab: { fontFamily: fonts.bodyBold, fontSize: 11, lineHeight: 14 },
  button: { fontFamily: fonts.bodyBold, fontSize: 17, lineHeight: 22 },
  chip: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 18 },
} satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;

export const radii = { xs: 9, sm: 10, md: 12, lg: 14, card: 16, xl: 20, sheet: 24, pill: 999 } as const;
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const sizes = {
  touch: 44,
  cta: 54,
  ctaSm: 46,
  input: 52,
  chip: 34,
  statusChip: 28,
  tabBar: 84,
  avatarSm: 30,
  avatarMd: 38,
  avatarLg: 44,
  screenPad: 20,
  authPad: 24,
} as const;

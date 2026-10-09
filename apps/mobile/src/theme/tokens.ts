import { Appearance, type TextStyle } from 'react-native';

// The ONLY place colors, fonts, sizes and radii are defined. See docs/DESIGN.md §1.
const dark = {
  bg: '#0D0D0F',
  surface: '#17171B',
  surface2: '#202026',
  sheet: '#141418',
  tabBar: '#111114',
  // Floating tab bar where liquid glass is unavailable (Android, iOS < 26).
  tabBarGlass: 'rgba(23,23,27,0.88)',
  tabBarTint: 'rgba(13,13,15,0.45)', // tint on liquid glass so labels stay readable over content
  shadow: '#000000',
  // FIFA-style player card tiers (same in both themes): gradient top → bottom, plus dark ink on it.
  cardGoldA: '#F6DB8C', cardGoldB: '#B98A2C',
  cardSilverA: '#EEF0F2', cardSilverB: '#9DA4AC',
  cardBronzeA: '#EBB383', cardBronzeB: '#97582B',
  cardInk: '#22190A', cardInkMuted: '#4A3B1E',
  // Two sides on the match page (koyu / açık forma), same in both themes; contrast ≥ 4.5:1 on each.
  jerseyDark: '#1B1B20', onJerseyDark: '#F4F3F0', onJerseyDarkMuted: '#A3A2A8',
  jerseyLight: '#ECEAE5', onJerseyLight: '#17171B', onJerseyLightMuted: '#55545A',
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
  netLine: '#3A3A42',
  ball: '#F4F3F0',
  thumb: '#F4F3F0',
  // Page backdrop: mown-pitch stripes + lines, faint green and blurred. Text keeps >= 4.5:1 over the stripes.
  fieldStripe: 'rgba(46,140,80,0.07)',
  fieldLine: 'rgba(46,140,80,0.10)',
};

// Light: same roles; the coral is deepened (#BC3814) so text/buttons keep ≥ 4.5:1 on white and on the green backdrop.
const light: typeof dark = {
  bg: '#F7F6F3',
  surface: '#FFFFFF',
  surface2: '#F0EEEA',
  sheet: '#FFFFFF',
  tabBar: '#FFFFFF',
  tabBarGlass: 'rgba(255,255,255,0.90)',
  tabBarTint: 'rgba(255,255,255,0.55)',
  shadow: '#000000',
  // FIFA-style player card tiers (same in both themes): gradient top → bottom, plus dark ink on it.
  cardGoldA: '#F6DB8C', cardGoldB: '#B98A2C',
  cardSilverA: '#EEF0F2', cardSilverB: '#9DA4AC',
  cardBronzeA: '#EBB383', cardBronzeB: '#97582B',
  cardInk: '#22190A', cardInkMuted: '#4A3B1E',
  // Two sides on the match page (koyu / açık forma), same in both themes; contrast ≥ 4.5:1 on each.
  jerseyDark: '#1B1B20', onJerseyDark: '#F4F3F0', onJerseyDarkMuted: '#A3A2A8',
  jerseyLight: '#ECEAE5', onJerseyLight: '#17171B', onJerseyLightMuted: '#55545A',
  border: '#E4E1DB',
  borderStrong: '#CBC7BF',
  radioOff: '#A9A59C',
  divider: '#ECE9E4',
  text: '#141416',
  textMuted: '#5C5B62',
  textFaint: '#E4E1DB',
  accent: '#BC3814',
  onAccent: '#FFFFFF',
  success: '#0B7A4C',
  successBg: '#E2F4EB',
  overlay: 'rgba(20,20,22,0.35)',
  avatarA: '#E6E3DD',
  avatarB: '#DAD6CF',
  mapBg: '#EEEBE4',
  mapBlock: '#E4E0D7',
  mapRoad: '#FFFFFF',
  mapPark: '#D8EBD9',
  mapWater: '#CFE2EF',
  pitchLine: '#E1DDD5',
  turfA: '#EEF3EC',
  turfB: '#E6EEE3',
  turfLine: '#D6E2D1',
  qrLight: '#FFFFFF',
  qrDark: '#141416',
  netLine: '#CBC7BF',
  ball: '#141416',
  thumb: '#FFFFFF',
  fieldStripe: 'rgba(46,140,80,0.05)',
  fieldLine: 'rgba(46,140,80,0.09)',
};

export type Scheme = 'light' | 'dark';
const palettes: Record<Scheme, typeof dark> = { dark, light };

// Follows the system appearance. `colors` is mutated in place on a switch, so every
// `colors.x` read at render time is current; module-level style sheets use themed() below.
let scheme: Scheme = Appearance.getColorScheme() === 'light' ? 'light' : 'dark';
let version = 0;
export const colors = { ...palettes[scheme] };
export const currentScheme = () => scheme;

export function setScheme(next: Scheme) {
  if (next === scheme) return;
  scheme = next;
  Object.assign(colors, palettes[next]);
  version += 1;
}

/** A style object built from `colors`, rebuilt after the scheme changes. Use for module-level StyleSheets. */
export function themed<S extends object>(make: () => S): S {
  let built = -1;
  let value = {} as S;
  return new Proxy({} as S, {
    get(_, key) {
      if (built !== version) { value = make(); built = version; }
      return value[key as keyof S];
    },
  });
}

export const fonts = {
  display: 'BarlowCondensed_700Bold',
  displaySemi: 'BarlowCondensed_600SemiBold',
  body: 'Barlow_400Regular',
  bodyMedium: 'Barlow_500Medium',
  bodySemi: 'Barlow_600SemiBold',
  bodyBold: 'Barlow_700Bold',
} as const;

export const type = themed(() => ({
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
}) satisfies Record<string, TextStyle>);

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
  /** Floating tab bar capsule; tab screens leave this much room at the bottom. */
  tabBar: 64,
  avatarSm: 30,
  avatarMd: 38,
  avatarLg: 44,
  screenPad: 20,
  authPad: 24,
} as const;

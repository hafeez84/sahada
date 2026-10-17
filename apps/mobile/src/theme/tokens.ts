import { Appearance, type TextStyle } from 'react-native';

// The ONLY place colors, fonts, sizes and radii are defined. See docs/DESIGN.md §1.
// FIFA-style look (design/fifa, approved 2026-10-10): pitch-green grounds, angled panels, gold + volt green (main colour, 2026-10-10).
const dark = {
  bg: '#07120D', // night-pitch ground (lines / night backdrops)
  board: '#0B1A14', // tactics-board ground (the default backdrop)
  surface: '#0E1914',
  surface2: '#16231C',
  sheet: '#0C1712',
  tabBar: '#050A08',
  // Floating tab bar where liquid glass is unavailable (Android, iOS < 26).
  tabBarGlass: 'rgba(5,10,8,0.94)',
  tabBarTint: 'rgba(5,10,8,0.5)', // tint on liquid glass so labels stay readable over content
  // Angled panels sit translucent over the backdrop; their edges are a thin gold line.
  panel: 'rgba(0,0,0,0.40)',
  nav: '#050A08', // tab bar (opaque: list text must not show through)
  slotBg: 'rgba(198,242,58,0.08)', // open lobby slot
  heroTrack: 'rgba(13,13,15,0.25)', // fill-bar track on volt tiles
  navOn: '#F6DB8C',
  line: 'rgba(246,219,140,0.25)',
  lineSoft: 'rgba(255,255,255,0.10)',
  track: 'rgba(255,255,255,0.10)',
  gold: '#F6DB8C', // gold fills and gold text (≥ 10:1 on the ground)
  goldDeep: '#B98A2C',
  accentFill: '#C6F23A', // volt fills (buttons, badges) with onAccent text — same in both themes
  accentFillDeep: '#9BD11A',
  stripe: 'rgba(46,140,80,0.10)', // mown stripes under lines/night
  dot: 'rgba(244,243,240,0.10)', // tactics-board dots
  chalk: 'rgba(244,243,240,0.10)', // pitch-line markings
  beam: 'rgba(255,240,200,0.16)', // floodlight beams
  lamp: '#FFF6D8',
  shadow: '#000000',
  // FIFA-style player card tiers (same in both themes): gradient top → bottom, plus dark ink on it.
  cardGoldA: '#F6DB8C', cardGoldB: '#B98A2C',
  goldFillB: '#D4A645', // gold buttons/selected chips run cardGoldA → goldFillB
  chalkWhite: '#F4F3F0', // the centre ball button face
  cardSilverA: '#EEF0F2', cardSilverB: '#9DA4AC',
  cardBronzeA: '#EBB383', cardBronzeB: '#97582B',
  cardInk: '#22190A', cardInkMuted: '#4A3B1E',
  // Two sides on the match page (koyu / açık forma), same in both themes; contrast ≥ 4.5:1 on each.
  jerseyDark: '#1B1B20', onJerseyDark: '#F4F3F0', onJerseyDarkMuted: '#A3A2A8',
  jerseyLight: '#ECEAE5', onJerseyLight: '#17171B', onJerseyLightMuted: '#55545A',
  border: 'rgba(246,219,140,0.22)',
  borderStrong: 'rgba(255,255,255,0.24)',
  radioOff: '#4A4A52',
  divider: 'rgba(255,255,255,0.08)',
  text: '#F4F3F0',
  textMuted: '#A9A8AE',
  textFaint: '#1E2A23', // decorative text behind sheets only
  accent: '#C6F23A', // volt as text/icon on the dark ground (14:1)
  danger: '#FF7A66', // errors and destructive actions
  onAccent: '#0D0D0F',
  success: '#3DD6E0', // confirmed / arrived: teal, so it never reads as the volt main colour
  successBg: '#0E2226',
  overlay: 'rgba(0,0,0,0.55)',
  avatarA: '#2A2A31',
  avatarB: '#34343C',
  mapBg: '#111115',
  mapBlock: '#18181E',
  mapRoad: '#1F1F26',
  mapPark: '#13201A',
  mapWater: '#13202C',
  qrLight: '#F4F3F0',
  qrDark: '#0D0D0F',
  netLine: '#3A3A42',
  ball: '#F4F3F0',
  thumb: '#F4F3F0',
};

// Light: same roles; volt text is deepened (#4C6400) so text keeps ≥ 4.5:1 on the light ground; fills stay volt with dark ink.
const light: typeof dark = {
  bg: '#F2EFE6',
  board: '#E9F0E6',
  surface: '#FFFFFF',
  surface2: '#F7F4EC',
  sheet: '#FFFFFF',
  tabBar: '#FFFFFF',
  tabBarGlass: 'rgba(255,255,255,0.96)',
  tabBarTint: 'rgba(255,255,255,0.6)',
  panel: '#FFFFFF',
  nav: '#FFFFFF',
  slotBg: 'rgba(76,100,0,0.08)',
  heroTrack: 'rgba(13,13,15,0.25)',
  navOn: '#4C6400',
  line: 'rgba(138,100,22,0.30)',
  lineSoft: 'rgba(18,20,18,0.10)',
  track: 'rgba(18,20,18,0.10)',
  gold: '#7A5710', // gold as text on light grounds (6.3:1); gold fills use cardGoldA/B
  goldDeep: '#B98A2C',
  accentFill: '#C6F23A',
  accentFillDeep: '#9BD11A',
  stripe: 'rgba(46,140,80,0.08)',
  dot: 'rgba(19,112,72,0.18)',
  chalk: 'rgba(19,112,72,0.22)',
  beam: 'rgba(255,214,120,0.30)',
  lamp: '#FFFFFF',
  shadow: '#000000',
  // FIFA-style player card tiers (same in both themes): gradient top → bottom, plus dark ink on it.
  cardGoldA: '#F6DB8C', cardGoldB: '#B98A2C',
  goldFillB: '#D4A645', // gold buttons/selected chips run cardGoldA → goldFillB
  chalkWhite: '#F4F3F0', // the centre ball button face
  cardSilverA: '#EEF0F2', cardSilverB: '#9DA4AC',
  cardBronzeA: '#EBB383', cardBronzeB: '#97582B',
  cardInk: '#22190A', cardInkMuted: '#4A3B1E',
  // Two sides on the match page (koyu / açık forma), same in both themes; contrast ≥ 4.5:1 on each.
  jerseyDark: '#1B1B20', onJerseyDark: '#F4F3F0', onJerseyDarkMuted: '#A3A2A8',
  jerseyLight: '#ECEAE5', onJerseyLight: '#17171B', onJerseyLightMuted: '#55545A',
  border: 'rgba(138,100,22,0.28)',
  borderStrong: 'rgba(18,20,18,0.22)',
  radioOff: '#A9A59C',
  divider: 'rgba(18,20,18,0.08)',
  text: '#121412',
  textMuted: '#5A5852',
  textFaint: '#E4E1DB',
  accent: '#4C6400', // volt as text on light grounds (5.8:1)
  danger: '#B3261E',
  onAccent: '#0D0D0F', // dark ink on volt and gold fills (same as dark mode)
  success: '#0F6E78',
  successBg: '#E0F2F4',
  overlay: 'rgba(20,20,22,0.35)',
  avatarA: '#E6E3DD',
  avatarB: '#DAD6CF',
  mapBg: '#EEEBE4',
  mapBlock: '#E4E0D7',
  mapRoad: '#FFFFFF',
  mapPark: '#D8EBD9',
  mapWater: '#CFE2EF',
  qrLight: '#FFFFFF',
  qrDark: '#141416',
  netLine: '#CBC7BF',
  ball: '#141416',
  thumb: '#FFFFFF',
};

/** Favourite-club shields (two club colours, same in both themes). Real crests are trademarks, so colours only. */
export const clubColors: Record<string, readonly [string, string]> = {
  Galatasaray: ['#A90432', '#FDB912'], Fenerbahçe: ['#163962', '#FFED00'], Beşiktaş: ['#000000', '#FFFFFF'],
  Trabzonspor: ['#7A1E33', '#6CACE4'], Başakşehir: ['#F26522', '#1D2A5A'], Samsunspor: ['#E30613', '#FFFFFF'],
  Göztepe: ['#FFD200', '#E30613'], Kasımpaşa: ['#1B3C7A', '#FFFFFF'], Eyüpspor: ['#6A1B9A', '#FFD200'],
  Konyaspor: ['#00843D', '#FFFFFF'], Antalyaspor: ['#E30613', '#FFFFFF'], Alanyaspor: ['#F58220', '#009A44'],
  'Gaziantep FK': ['#D71920', '#000000'], Kayserispor: ['#FFD200', '#E30613'], 'Çaykur Rizespor': ['#00843D', '#1E5AA8'],
  Kocaelispor: ['#00843D', '#000000'], Gençlerbirliği: ['#E30613', '#000000'], 'Fatih Karagümrük': ['#E30613', '#000000'],
  'Yeni Malatyaspor': ['#FFD200', '#000000'], Sivasspor: ['#E30613', '#FFFFFF'], Bursaspor: ['#00843D', '#FFFFFF'],
  Ankaragücü: ['#001F5B', '#FFD200'], 'Adana Demirspor': ['#13294B', '#6CACE4'],
};
/** Initials on a club shield: white with a dark outline, readable on any club colour. */
export const clubInk = { fill: '#FFFFFF', outline: '#0D0D0F' } as const;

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
  /** Big italic headings, button labels and scores (the FIFA look). */
  // Android measures this italic face narrower than it draws: a content-sized label with spaces loses its
  // last word to a hidden second line. Give such single-line labels numberOfLines={1}.
  displayItalic: 'BarlowCondensed_800ExtraBold_Italic',
  displayHeavy: 'BarlowCondensed_800ExtraBold',
  displaySemi: 'BarlowCondensed_600SemiBold',
  body: 'Barlow_400Regular',
  bodyMedium: 'Barlow_500Medium',
  bodySemi: 'Barlow_600SemiBold',
  bodyBold: 'Barlow_700Bold',
} as const;

export const type = themed(() => ({
  hero: { fontFamily: fonts.displayItalic, fontSize: 46, lineHeight: 46, textTransform: 'uppercase', color: colors.text },
  h1: { fontFamily: fonts.displayItalic, fontSize: 36, lineHeight: 38, textTransform: 'uppercase', color: colors.text },
  h1Sm: { fontFamily: fonts.displayItalic, fontSize: 30, lineHeight: 32, textTransform: 'uppercase', color: colors.text },
  /** Section labels on the angled screens ("BU HAFTA", "OYUN MODU"). */
  kicker: { fontFamily: fonts.display, fontSize: 13, lineHeight: 16, letterSpacing: 2, textTransform: 'uppercase', color: colors.textMuted },
  /** Condensed bold for card names, tile times and badges. */
  condensed: { fontFamily: fonts.displayHeavy, fontSize: 18, lineHeight: 20, textTransform: 'uppercase', color: colors.text },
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
  label: { fontFamily: fonts.display, fontSize: 13, lineHeight: 16, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.textMuted },
  tab: { fontFamily: fonts.display, fontSize: 11, lineHeight: 14, letterSpacing: 1, textTransform: 'uppercase' },
  button: { fontFamily: fonts.displayItalic, fontSize: 22, lineHeight: 24, textTransform: 'uppercase' },
  chip: { fontFamily: fonts.displayHeavy, fontSize: 15, lineHeight: 18, textTransform: 'uppercase' },
}) satisfies Record<string, TextStyle>);

export type TypeVariant = keyof typeof type;

// FIFA look: sharp corners everywhere (shapes come from AngledBox); only pills and avatars stay round.
export const radii = { xs: 2, sm: 2, md: 2, lg: 2, card: 2, xl: 2, sheet: 0, pill: 999 } as const;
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

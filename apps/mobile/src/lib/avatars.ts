import type { ImageSourcePropType } from 'react-native';

/** "Efsane hareketler": the illustrated card pictures (0047/0050 profiles.avatar). Bundled, so they work offline. */
export const AVATARS = {
  bicycle: require('../../assets/avatars/bicycle.webp'),
  panenka: require('../../assets/avatars/panenka.webp'),
  rabona: require('../../assets/avatars/rabona.webp'),
  header: require('../../assets/avatars/header.webp'),
  keeper: require('../../assets/avatars/keeper.webp'),
  freekick: require('../../assets/avatars/freekick.webp'),
  tackle: require('../../assets/avatars/tackle.webp'),
  kneeslide: require('../../assets/avatars/kneeslide.webp'),
  knuckle: require('../../assets/avatars/knuckle.webp'),
  dribble: require('../../assets/avatars/dribble.webp'),
  rainbow: require('../../assets/avatars/rainbow.webp'),
  longshot: require('../../assets/avatars/longshot.webp'),
  roulette: require('../../assets/avatars/roulette.webp'),
  elastico: require('../../assets/avatars/elastico.webp'),
  scorpion: require('../../assets/avatars/scorpion.webp'),
  stepover: require('../../assets/avatars/stepover.webp'),
  cruyff: require('../../assets/avatars/cruyff.webp'),
  chip: require('../../assets/avatars/chip.webp'),
} satisfies Record<string, ImageSourcePropType>;

export type AvatarKey = keyof typeof AVATARS;
export const AVATAR_KEYS = Object.keys(AVATARS) as AvatarKey[];
export const avatarSource = (key?: string | null) => (key && key in AVATARS ? AVATARS[key as AvatarKey] : undefined);

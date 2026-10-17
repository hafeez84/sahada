import type { ImageSourcePropType } from 'react-native';

/** "Efsane hareketler": the illustrated card pictures (0047 profiles.avatar). Bundled, so they work offline. */
export const AVATARS = {
  bicycle: require('../../assets/avatars/bicycle.webp'),
  panenka: require('../../assets/avatars/panenka.webp'),
  rabona: require('../../assets/avatars/rabona.webp'),
  header: require('../../assets/avatars/header.webp'),
  keeper: require('../../assets/avatars/keeper.webp'),
  freekick: require('../../assets/avatars/freekick.webp'),
  tackle: require('../../assets/avatars/tackle.webp'),
  kneeslide: require('../../assets/avatars/kneeslide.webp'),
} satisfies Record<string, ImageSourcePropType>;

export type AvatarKey = keyof typeof AVATARS;
export const AVATAR_KEYS = Object.keys(AVATARS) as AvatarKey[];
export const avatarSource = (key?: string | null) => (key && key in AVATARS ? AVATARS[key as AvatarKey] : undefined);

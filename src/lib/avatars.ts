import avatarAlok from '../assets/images/avatar_alok_1797179947806.jpg';
import avatarHayato from '../assets/images/avatar_hayato_1797179947059.jpg';
import avatarKelly from '../assets/images/avatar_kelly_1797179946669.jpg';
import avatarMoco from '../assets/images/avatar_moco_1797179948235.jpg';
import type { CharacterId, PlayerProfile } from '../game/types';

export const CHARACTER_AVATARS: Record<CharacterId, string> = {
  kelly: avatarKelly,
  alok: avatarAlok,
  hayato: avatarHayato,
  moco: avatarMoco,
  noel: avatarAlok,
};

export function resolveProfileAvatarUrl(profile: PlayerProfile): string {
  if (profile.avatarId === 'google' && profile.linkedAccounts?.google?.avatarUrl) {
    return profile.linkedAccounts.google.avatarUrl;
  }
  if (profile.avatarId === 'facebook' && profile.linkedAccounts?.facebook?.avatarUrl) {
    return profile.linkedAccounts.facebook.avatarUrl;
  }
  if (profile.avatarId && profile.avatarId in CHARACTER_AVATARS) {
    return CHARACTER_AVATARS[profile.avatarId as CharacterId];
  }
  return CHARACTER_AVATARS[profile.selectedCharacter] ?? avatarKelly;
}

export function resolvePublicAvatarUrl(subject: {
  selectedCharacter: CharacterId;
  avatarId?: CharacterId | 'google' | 'facebook';
  avatarUrl?: string;
}): string {
  if (
    (subject.avatarId === 'google' || subject.avatarId === 'facebook') &&
    typeof subject.avatarUrl === 'string' &&
    subject.avatarUrl.startsWith('https://')
  ) {
    return subject.avatarUrl;
  }
  if (subject.avatarId && subject.avatarId in CHARACTER_AVATARS) {
    return CHARACTER_AVATARS[subject.avatarId as CharacterId];
  }
  return CHARACTER_AVATARS[subject.selectedCharacter] ?? avatarKelly;
}

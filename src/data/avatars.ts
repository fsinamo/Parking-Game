import {AvatarConfig} from '../types/game';

export const SKIN_TONES = [
  {id: 'light', name: 'Cerah', hex: '#FCD5B5'},
  {id: 'warm', name: 'Kuning Langsat', hex: '#EAB892'},
  {id: 'tan', name: 'Sawo Matang', hex: '#C68B59'},
  {id: 'bronze', name: 'Cokelat Hangat', hex: '#9E6240'},
  {id: 'deep', name: 'Gelap', hex: '#633B28'},
];

export const HAIR_STYLES: Array<{id: AvatarConfig['hairStyle']; name: string; unlockStars: number}> = [
  {id: 'neat', name: 'Rapi Klasik', unlockStars: 0},
  {id: 'pompadour', name: 'Pompadour', unlockStars: 0},
  {id: 'hijab', name: 'Hijab Modern', unlockStars: 0},
  {id: 'ponytail', name: 'Kuncir Sport', unlockStars: 0},
  {id: 'cap', name: 'Topi Valet', unlockStars: 3},
  {id: 'helmet', name: 'Helm Balap', unlockStars: 8},
];

export const HAIR_COLORS = [
  {id: 'obsidian', name: 'Hitam', hex: '#1E293B'},
  {id: 'espresso', name: 'Cokelat Tua', hex: '#451A03'},
  {id: 'amber', name: 'Karamel', hex: '#B45309'},
  {id: 'crimson', name: 'Merah', hex: '#B91C1C'},
  {id: 'cobalt', name: 'Biru', hex: '#1D4ED8'},
  {id: 'silver', name: 'Perak', hex: '#CBD5E1'},
];

export const EXPRESSIONS: Array<{id: AvatarConfig['expression']; name: string; unlockStars: number}> = [
  {id: 'confident', name: 'Percaya Diri', unlockStars: 0},
  {id: 'smile', name: 'Ramah', unlockStars: 0},
  {id: 'focused', name: 'Fokus Penuh', unlockStars: 0},
  {id: 'shades', name: 'Kacamata Gelap', unlockStars: 4},
  {id: 'aviator', name: 'Kacamata Aviator', unlockStars: 10},
];

export const AVATAR_BGS = [
  {id: 'slate', name: 'Abu Aspal', hex: '#1E293B'},
  {id: 'amber', name: 'Senja Amber', hex: '#92400E'},
  {id: 'navy', name: 'Biru Malam', hex: '#1E3A8A'},
  {id: 'emerald', name: 'Hijau Sirkuit', hex: '#065F46'},
  {id: 'crimson', name: 'Merah Paddock', hex: '#7F1D1D'},
  {id: 'violet', name: 'Ungu Neon', hex: '#4C1D95'},
];

export const AVATAR_FRAMES: Array<{id: AvatarConfig['frameId']; name: string; stroke: string; unlockStars: number}> = [
  {id: 'silver', name: 'Bingkai Baja', stroke: '#64748B', unlockStars: 0},
  {id: 'amber', name: 'Sinyal Amber', stroke: '#F59E0B', unlockStars: 3},
  {id: 'emerald', name: 'Presisi Zamrud', stroke: '#10B981', unlockStars: 7},
  {id: 'carbon', name: 'Karbon Hitam', stroke: '#E2E8F0', unlockStars: 12},
  {id: 'crown', name: 'Mahkota Juara', stroke: '#FBBF24', unlockStars: 18},
];

export const DEFAULT_AVATAR: AvatarConfig = {
  skinTone: '#EAB892',
  hairStyle: 'neat',
  hairColor: '#1E293B',
  expression: 'confident',
  bgColor: '#1E293B',
  frameId: 'silver',
  accentColor: '#F59E0B',
};

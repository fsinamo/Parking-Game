import {DecalStyleId, HeadlightTintId, RimStyleId, VehicleClassId, VehicleSpec} from '../types/game';

export const VEHICLE_SPECS: Record<VehicleClassId, VehicleSpec> = {
  hatchback: {
    id: 'hatchback',
    name: 'Brio Urban',
    subtitle: 'Kompak & lincah untuk celah perkotaan',
    length: 84,
    width: 40,
    wheelbase: 54,
    maxSteerDeg: 38,
    maxForwardSpeed: 235,
    maxReverseSpeed: 135,
    acceleration: 210,
    brakingPower: 380,
    unlockStars: 0,
    handlingLabel: 'Sangat Lincah',
  },
  sedan: {
    id: 'sedan',
    name: 'Civic Eksekutif',
    subtitle: 'Seimbang, halus, dan presisi tinggi',
    length: 98,
    width: 42,
    wheelbase: 64,
    maxSteerDeg: 35,
    maxForwardSpeed: 260,
    maxReverseSpeed: 145,
    acceleration: 225,
    brakingPower: 400,
    unlockStars: 3,
    handlingLabel: 'Seimbang',
  },
  suv: {
    id: 'suv',
    name: 'Fortuner Pro',
    subtitle: 'Bodi lebar dengan torsi mantap',
    length: 104,
    width: 46,
    wheelbase: 68,
    maxSteerDeg: 33,
    maxForwardSpeed: 245,
    maxReverseSpeed: 140,
    acceleration: 205,
    brakingPower: 370,
    unlockStars: 7,
    handlingLabel: 'Mantap & Lebar',
  },
  sport: {
    id: 'sport',
    name: 'GT Coupe',
    subtitle: 'Respons cepat dengan sudut belok tajam',
    length: 94,
    width: 44,
    wheelbase: 60,
    maxSteerDeg: 40,
    maxForwardSpeed: 300,
    maxReverseSpeed: 165,
    acceleration: 280,
    brakingPower: 450,
    unlockStars: 12,
    handlingLabel: 'Agresif',
  },
  pickup: {
    id: 'pickup',
    name: 'Ranger Niaga',
    subtitle: 'Sasis panjang untuk ujian parkir sejati',
    length: 116,
    width: 45,
    wheelbase: 76,
    maxSteerDeg: 31,
    maxForwardSpeed: 240,
    maxReverseSpeed: 135,
    acceleration: 195,
    brakingPower: 360,
    unlockStars: 18,
    handlingLabel: 'Radius Panjang',
  },
};

export interface PaintOption {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  unlockStars: number;
}

export const PAINT_OPTIONS: PaintOption[] = [
  {id: 'crimson', name: 'Merah Balap', primary: '#DC2626', secondary: '#991B1B', unlockStars: 0},
  {id: 'pearl', name: 'Putih Mutiara', primary: '#F1F5F9', secondary: '#CBD5E1', unlockStars: 0},
  {id: 'cobalt', name: 'Biru Elektrik', primary: '#2563EB', secondary: '#1D4ED8', unlockStars: 0},
  {id: 'graphite', name: 'Abu Grafit', primary: '#475569', secondary: '#334155', unlockStars: 0},
  {id: 'emerald', name: 'Hijau Zamrud', primary: '#059669', secondary: '#065F46', unlockStars: 3},
  {id: 'amber', name: 'Kuning Taksi', primary: '#F59E0B', secondary: '#B45309', unlockStars: 6},
  {id: 'midnight', name: 'Ungu Midnight', primary: '#6D28D9', secondary: '#4C1D95', unlockStars: 10},
  {id: 'gold', name: 'Emas Juara', primary: '#EAB308', secondary: '#A16207', unlockStars: 15},
];

export interface RimOption {
  id: RimStyleId;
  name: string;
  color: string;
  unlockStars: number;
}

export const RIM_OPTIONS: RimOption[] = [
  {id: 'steel', name: 'Standar Baja', color: '#94A3B8', unlockStars: 0},
  {id: 'spoke5', name: 'Sport 5-Palang', color: '#E2E8F0', unlockStars: 2},
  {id: 'turbine', name: 'Turbin Aero', color: '#CBD5E1', unlockStars: 5},
  {id: 'forged_gold', name: 'Emas Forged', color: '#FBBF24', unlockStars: 11},
  {id: 'carbon', name: 'Karbon Gelap', color: '#1E293B', unlockStars: 16},
];

export interface DecalOption {
  id: DecalStyleId;
  name: string;
  unlockStars: number;
}

export const DECAL_OPTIONS: DecalOption[] = [
  {id: 'none', name: 'Polos Pabrik', unlockStars: 0},
  {id: 'stripes', name: 'Garis Balap Kembar', unlockStars: 4},
  {id: 'valet01', name: 'Nomor Valet 01', unlockStars: 8},
  {id: 'checker', name: 'Aksen Catur', unlockStars: 13},
  {id: 'side_flame', name: 'Grafis Kilat', unlockStars: 20},
];

export interface HeadlightOption {
  id: HeadlightTintId;
  name: string;
  beamColor: string;
  bulbColor: string;
  unlockStars: number;
}

export const HEADLIGHT_OPTIONS: HeadlightOption[] = [
  {id: 'halogen', name: 'Halogen Hangat', beamColor: 'rgba(254, 240, 138, 0.24)', bulbColor: '#FEF08A', unlockStars: 0},
  {id: 'xenon', name: 'LED Putih Xenon', beamColor: 'rgba(248, 250, 252, 0.28)', bulbColor: '#F8FAFC', unlockStars: 4},
  {id: 'ice_blue', name: 'Biru Es Kristal', beamColor: 'rgba(125, 211, 252, 0.26)', bulbColor: '#7DD3FC', unlockStars: 9},
  {id: 'rally_gold', name: 'Emas Rally', beamColor: 'rgba(251, 191, 36, 0.28)', bulbColor: '#FBBF24', unlockStars: 14},
];

export function getPaintOption(paintId: string): PaintOption {
  return PAINT_OPTIONS.find((p) => p.id === paintId) ?? PAINT_OPTIONS[0];
}

export function getHeadlightOption(id: HeadlightTintId): HeadlightOption {
  return HEADLIGHT_OPTIONS.find((h) => h.id === id) ?? HEADLIGHT_OPTIONS[0];
}

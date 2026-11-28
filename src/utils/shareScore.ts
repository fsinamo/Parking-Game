import {VEHICLE_SPECS} from '../data/vehicles';
import {PlayerProfile} from '../types/game';

export interface ShareScoreData {
  levelTitle: string;
  levelId: number;
  score: number;
  stars: number;
  timeSec: number;
  precisionPct: number;
  isMultiplayer?: boolean;
  rank?: number;
}

export function buildShareText(profile: PlayerProfile, data: ShareScoreData): string {
  const carName = VEHICLE_SPECS[profile.vehicle.classId]?.name ?? 'Mobil';
  const starStr = '★'.repeat(data.stars) + '☆'.repeat(Math.max(0, 3 - data.stars));
  if (data.isMultiplayer && data.rank) {
    return `Saya meraih Juara #${data.rank} di Mode Multiplayer ParkirPro (${data.levelTitle}) dengan ${carName}! Waktu ${data.timeSec.toFixed(1)}d · Presisi ${data.precisionPct}%. Ayo tantang skor saya!`;
  }
  return `Saya baru saja menaklukkan Level ${data.levelId}: ${data.levelTitle} di ParkirPro! Skor ${data.score.toLocaleString('id-ID')} (${starStr}) · Waktu ${data.timeSec.toFixed(1)}d · Presisi ${data.precisionPct}% menggunakan ${carName}.`;
}

export async function generateScoreCardBlob(
  profile: PlayerProfile,
  data: ShareScoreData
): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Background
  const grad = ctx.createLinearGradient(0, 0, 1200, 630);
  grad.addColorStop(0, '#0F1419');
  grad.addColorStop(1, '#1E2730');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 630);

  // Decorative parking bay frame
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 12]);
  ctx.strokeRect(42, 42, 1116, 546);
  ctx.setLineDash([]);

  // Brand title
  ctx.fillStyle = '#F59E0B';
  ctx.font = 'bold 34px Outfit, sans-serif';
  ctx.fillText('ParkirPro', 82, 112);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 22px Plus Jakarta Sans, sans-serif';
  ctx.fillText(
    data.isMultiplayer
      ? `Hasil Balapan Multiplayer · Peringkat #${data.rank ?? 1}`
      : `Pencapaian Arena · Level ${data.levelId}`,
    82,
    150
  );

  // Main Headline
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 54px Outfit, sans-serif';
  ctx.fillText(data.levelTitle, 82, 232);

  // Driver line
  const carName = VEHICLE_SPECS[profile.vehicle.classId]?.name ?? 'Kendaraan';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 26px Plus Jakarta Sans, sans-serif';
  ctx.fillText(`Pengemudi: ${profile.playerName}  ·  ${carName}`, 82, 286);

  // Score hero box
  ctx.fillStyle = '#161D24';
  ctx.beginPath();
  ctx.roundRect(82, 336, 1036, 194, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Metrics
  const cols = [
    {label: 'SKOR AKHIR', value: data.score.toLocaleString('id-ID'), color: '#F59E0B'},
    {label: 'BINTANG', value: '★'.repeat(data.stars) + '☆'.repeat(3 - data.stars), color: '#FBBF24'},
    {label: 'WAKTU', value: `${data.timeSec.toFixed(1)} dtk`, color: '#F8FAFC'},
    {label: 'PRESISI', value: `${data.precisionPct}%`, color: '#10B981'},
  ];

  cols.forEach((col, i) => {
    const cx = 132 + i * 250;
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 18px Plus Jakarta Sans, sans-serif';
    ctx.fillText(col.label, cx, 396);
    ctx.fillStyle = col.color;
    ctx.font = 'bold 46px JetBrains Mono, monospace';
    ctx.fillText(col.value, cx, 466);
  });

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export function getSocialShareUrls(text: string) {
  const url = typeof window !== 'undefined' ? window.location.origin : '';
  const encodedText = encodeURIComponent(text);
  const encodedUrl = encodeURIComponent(url);
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
    twitter: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`,
  };
}

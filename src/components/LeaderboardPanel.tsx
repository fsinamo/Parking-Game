import React, {useCallback, useEffect, useState} from 'react';
import {RefreshCw, Share2, Star, Trophy, WifiOff} from 'lucide-react';
import {LEVELS} from '../data/levels';
import {VEHICLE_SPECS} from '../data/vehicles';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {LeaderboardEntry, PlayerProfile} from '../types/game';
import {ShareScoreData} from '../utils/shareScore';
import {cacheLeaderboard, getCachedLeaderboard, getPendingScores} from '../utils/storage';
import {AvatarBadge} from './AvatarBadge';

interface LeaderboardPanelProps {
  profile: PlayerProfile;
  onOpenShare: (data: ShareScoreData) => void;
}

export const LeaderboardPanel: React.FC<LeaderboardPanelProps> = ({profile, onOpenShare}) => {
  const isOnline = useOnlineStatus();
  const [selectedLevel, setSelectedLevel] = useState<number>(0);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  const fetchBoard = useCallback(async (lvlId: number) => {
    setLoading(true);
    setErrorMsg(null);
    setPendingCount(getPendingScores().length);

    try {
      const res = await fetch(`/api/leaderboard?levelId=${lvlId}`);
      if (!res.ok) throw new Error('Gagal memuat papan peringkat');
      const data = (await res.json()) as {entries: LeaderboardEntry[]};
      setEntries(data.entries);
      cacheLeaderboard(lvlId, data.entries);
    } catch {
      const cached = getCachedLeaderboard(lvlId);
      setEntries(cached);
      if (cached.length === 0) {
        setErrorMsg('Papan peringkat global membutuhkan koneksi internet.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBoard(selectedLevel);
  }, [selectedLevel, fetchBoard]);

  const myEntry = entries.find((e) => e.playerId === profile.playerId);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
            Papan Peringkat Global
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Bandingkan skor terbaik, ketepatan parkir, dan waktu tempuh Anda dengan pengemudi lain
          </p>
        </div>

        <div className="flex items-center gap-3">
          {pendingCount > 0 && (
            <span className="text-xs font-medium text-amber-400">
              {pendingCount} skor menunggu sinkronisasi
            </span>
          )}
          {myEntry && (
            <button
              type="button"
              onClick={() =>
                onOpenShare({
                  levelId: selectedLevel === 0 ? 1 : selectedLevel,
                  levelTitle:
                    selectedLevel === 0
                      ? 'Peringkat Total Global'
                      : LEVELS.find((l) => l.id === selectedLevel)?.title ?? 'Arena',
                  score: myEntry.score,
                  stars: Math.min(3, myEntry.stars),
                  timeSec: myEntry.timeSec,
                  precisionPct: myEntry.precisionPct,
                })
              }
              className="flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
            >
              <Share2 className="h-4 w-4" />
              Bagikan Peringkat Saya
            </button>
          )}
          <button
            type="button"
            onClick={() => fetchBoard(selectedLevel)}
            className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Segarkan
          </button>
        </div>
      </div>

      {/* Interactive Filter Tabs */}
      <div className="mt-6 flex items-center gap-1.5 overflow-x-auto pb-2">
        <button
          type="button"
          onClick={() => setSelectedLevel(0)}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
            selectedLevel === 0
              ? 'bg-amber-500 text-slate-950'
              : 'bg-[#161D24] text-slate-300 hover:bg-white/10'
          }`}
        >
          Semua Level
        </button>
        {LEVELS.map((lvl) => (
          <button
            key={lvl.id}
            type="button"
            onClick={() => setSelectedLevel(lvl.id)}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              selectedLevel === lvl.id
                ? 'bg-amber-500 text-slate-950'
                : 'bg-[#161D24] text-slate-300 hover:bg-white/10'
            }`}
          >
            Lv {lvl.id}
          </button>
        ))}
      </div>

      {!isOnline && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <WifiOff className="h-4 w-4 text-amber-400" />
          Menampilkan data peringkat tersimpan terakhir (Mode Offline).
        </div>
      )}

      {/* Table */}
      <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-[#161D24]">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-400">
            Memuat data papan peringkat...
          </div>
        ) : errorMsg && entries.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-400">{errorMsg}</div>
        ) : entries.length === 0 ? (
          <div className="p-12 text-center">
            <Trophy className="mx-auto h-10 w-10 text-slate-600" />
            <p className="mt-3 text-sm font-medium text-slate-300">
              Belum ada catatan skor untuk level ini
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Jadilah yang pertama mencetak rekor di level ini!
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-[#0F1419]/60 text-xs font-semibold text-slate-400">
                  <th className="px-5 py-3.5">Peringkat</th>
                  <th className="px-5 py-3.5">Pengemudi</th>
                  <th className="px-5 py-3.5">Kendaraan</th>
                  <th className="px-5 py-3.5 text-right">Bintang</th>
                  <th className="px-5 py-3.5 text-right">Presisi</th>
                  <th className="px-5 py-3.5 text-right">Waktu</th>
                  <th className="px-5 py-3.5 text-right">Skor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {entries.map((entry, idx) => {
                  const isMe = entry.playerId === profile.playerId;
                  const rank = idx + 1;
                  const carName =
                    VEHICLE_SPECS[entry.vehicleClass]?.name ?? 'Brio Urban';
                  return (
                    <tr
                      key={entry.id}
                      className={isMe ? 'bg-amber-500/10' : 'hover:bg-white/[0.02]'}
                    >
                      <td className="px-5 py-3.5 font-mono-nums font-bold">
                        <span
                          className={
                            rank === 1
                              ? 'text-amber-400'
                              : rank === 2
                              ? 'text-slate-200'
                              : rank === 3
                              ? 'text-amber-700'
                              : 'text-slate-400'
                          }
                        >
                          #{rank}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <AvatarBadge avatar={entry.avatar} size={34} />
                          <div>
                            <div className="font-semibold text-white">
                              {entry.playerName}
                              {isMe && (
                                <span className="ml-2 text-xs font-normal text-amber-400">
                                  (Anda)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-300">{carName}</td>
                      <td className="px-5 py-3.5 text-right font-mono-nums font-semibold text-amber-400">
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3.5 w-3.5 fill-amber-400" />
                          {entry.stars}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono-nums text-emerald-400">
                        {entry.precisionPct}%
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono-nums text-slate-300">
                        {entry.timeSec.toFixed(1)}d
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono-nums text-base font-bold text-white">
                        {entry.score.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

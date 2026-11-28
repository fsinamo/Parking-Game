import React, {useState} from 'react';
import {
  CheckCircle2,
  Copy,
  Crown,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Send,
  Users,
  WifiOff,
} from 'lucide-react';
import {LEVELS} from '../data/levels';
import {VEHICLE_SPECS} from '../data/vehicles';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {ChatMessage, MultiplayerRoomInfo, PlayerProfile} from '../types/game';
import {AvatarBadge} from './AvatarBadge';

export interface PublicRoomSummary {
  code: string;
  levelId: number;
  playerCount: number;
  hostName: string;
}

interface MultiplayerPanelProps {
  profile: PlayerProfile;
  wsConnected: boolean;
  room: MultiplayerRoomInfo | null;
  publicRooms: PublicRoomSummary[];
  chatMessages: ChatMessage[];
  errorMsg: string | null;
  onRefreshRooms: () => void;
  onCreateRoom: (levelId: number) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onToggleReady: (ready: boolean) => void;
  onChangeRoomLevel: (levelId: number) => void;
  onStartRace: () => void;
  onSendChat: (text: string) => void;
}

const QUICK_CHATS = ['Siap balapan!', 'Hati-hati tikungan!', 'Parkir mulus!', 'Tanding ulang yuk!'];

export const MultiplayerPanel: React.FC<MultiplayerPanelProps> = ({
  profile,
  wsConnected,
  room,
  publicRooms,
  chatMessages,
  errorMsg,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onToggleReady,
  onChangeRoomLevel,
  onStartRace,
  onSendChat,
}) => {
  const isOnline = useOnlineStatus();
  const [joinCode, setJoinCode] = useState('');
  const [createLevel, setCreateLevel] = useState(1);
  const [chatText, setChatText] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  if (!isOnline) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-white/10 bg-[#161D24] p-8">
          <WifiOff className="mx-auto h-12 w-12 text-amber-400" />
          <h2 className="mt-4 text-xl font-bold text-white">
            Mode Multiplayer Membutuhkan Internet
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Saat ini perangkat Anda sedang offline. Anda tetap dapat memainkan semua 10 level Solo, Tutorial, dan Garasi secara penuh tanpa koneksi internet.
          </p>
        </div>
      </div>
    );
  }

  // Inside an active waiting / countdown room
  if (room) {
    const isHost = room.hostId === profile.playerId;
    const me = room.players.find((p) => p.id === profile.playerId);
    const levelInfo = LEVELS.find((l) => l.id === room.levelId) ?? LEVELS[0];
    const allReady = room.players.length >= 2 && room.players.every((p) => p.ready || p.id === room.hostId);

    const handleCopyCode = async () => {
      try {
        await navigator.clipboard.writeText(room.code);
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      } catch {
        // ignore
      }
    };

    const submitChat = (e: React.FormEvent) => {
      e.preventDefault();
      if (!chatText.trim()) return;
      onSendChat(chatText.trim());
      setChatText('');
    };

    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {room.status === 'countdown' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
            <div className="text-center">
              <div className="text-sm font-semibold text-amber-400">Bersiap di Garis Start</div>
              <div className="mt-2 font-mono-nums text-8xl font-extrabold text-white">
                {room.countdownSec}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-extrabold text-white">Ruang Balapan</h1>
              <button
                type="button"
                onClick={handleCopyCode}
                className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1 font-mono-nums text-sm font-bold text-amber-300 hover:bg-amber-500/25"
              >
                {room.code}
                <Copy className="h-3.5 w-3.5" />
                {copiedCode && <span className="text-[11px] font-sans">Tersalin</span>}
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Bagikan kode ruangan kepada teman agar mereka dapat bergabung secara real-time (maksimal 4 pemain)
            </p>
          </div>

          <button
            type="button"
            onClick={onLeaveRoom}
            className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10"
          >
            <LogOut className="h-4 w-4" />
            Keluar Ruangan
          </button>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
            {errorMsg}
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left: Players & Arena Control */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-2xl border border-white/10 bg-[#161D24] p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">
                  Peserta ({room.players.length}/4)
                </h2>
                <span className="text-xs text-slate-400">
                  Arena: Lv {levelInfo.id} · {levelInfo.title}
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0F1419] px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <AvatarBadge avatar={p.avatar} size={40} />
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                          {p.name}
                          {p.id === room.hostId && (
                            <Crown className="h-3.5 w-3.5 text-amber-400" aria-label="Host" />
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          {VEHICLE_SPECS[p.vehicle.classId]?.name ?? 'Brio Urban'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      {p.ready || p.id === room.hostId ? (
                        <span className="flex items-center gap-1 text-emerald-400">
                          <CheckCircle2 className="h-4 w-4" /> Siap
                        </span>
                      ) : (
                        <span className="text-slate-500">Menunggu</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {isHost && (
                <div className="mt-5 border-t border-white/10 pt-4">
                  <label className="block text-xs font-semibold text-slate-300">
                    Pilih Arena Balapan (Khusus Host)
                  </label>
                  <select
                    value={room.levelId}
                    onChange={(e) => onChangeRoomLevel(Number(e.target.value))}
                    className="mt-2 w-full rounded-xl border border-white/15 bg-[#0F1419] px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
                  >
                    {LEVELS.map((l) => (
                      <option key={l.id} value={l.id}>
                        Level {l.id} — {l.title} ({l.difficulty})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="mt-5 flex flex-wrap gap-3">
                {!isHost ? (
                  <button
                    type="button"
                    onClick={() => onToggleReady(!me?.ready)}
                    className={`flex-1 rounded-xl py-3 text-sm font-bold transition ${
                      me?.ready
                        ? 'border border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    }`}
                  >
                    {me?.ready ? 'Batalkan Status Siap' : 'Saya Siap Balapan'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={room.players.length < 2}
                    onClick={onStartRace}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Play className="h-4 w-4" />
                    {room.players.length < 2
                      ? 'Menunggu Pemain Lain Masuk...'
                      : allReady
                      ? 'Mulai Balapan Sekarang'
                      : 'Mulai Balapan (Semua Siap)'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right: Live Room Chat */}
          <div className="flex flex-col rounded-2xl border border-white/10 bg-[#161D24] p-5 lg:col-span-5">
            <h2 className="text-base font-bold text-white">Obrolan Ruangan</h2>
            <div className="mt-3 flex-1 space-y-2 overflow-y-auto rounded-xl border border-white/10 bg-[#0F1419] p-3 min-h-[220px] max-h-[300px]">
              {chatMessages.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">
                  Belum ada pesan. Sapa lawan Anda sebelum balapan dimulai!
                </p>
              ) : (
                chatMessages.map((m) => (
                  <div key={m.id} className="text-xs">
                    <span className="font-bold text-amber-400">{m.playerName}: </span>
                    <span className="text-slate-200">{m.text}</span>
                  </div>
                ))
              )}
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {QUICK_CHATS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onSendChat(q)}
                  className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-white/10"
                >
                  {q}
                </button>
              ))}
            </div>

            <form onSubmit={submitChat} className="mt-3 flex gap-2">
              <input
                type="text"
                maxLength={100}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Ketik pesan..."
                className="flex-1 rounded-xl border border-white/15 bg-[#0F1419] px-3.5 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
              />
              <button
                type="submit"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-slate-950 hover:bg-amber-400"
                aria-label="Kirim pesan"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // Lobby View (Create / Join / Public Rooms)
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
            Multiplayer Real-Time
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Adu cepat & ketepatan parkir secara langsung melawan pemain lain dalam satu arena
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium">
          <span
            className={`h-2 w-2 rounded-full ${
              wsConnected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
            }`}
          />
          <span className={wsConnected ? 'text-emerald-400' : 'text-amber-300'}>
            {wsConnected ? 'Server Real-Time Terhubung' : 'Menghubungkan ke server...'}
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {errorMsg}
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Create Room */}
        <div className="rounded-2xl border border-white/10 bg-[#161D24] p-6 lg:col-span-4">
          <h2 className="text-lg font-bold text-white">Buat Ruangan Baru</h2>
          <p className="mt-1 text-xs text-slate-400">
            Pilih arena parkir lalu undang teman dengan kode 6 huruf
          </p>

          <div className="mt-5">
            <label className="block text-xs font-semibold text-slate-300">Arena Parkir</label>
            <select
              value={createLevel}
              onChange={(e) => setCreateLevel(Number(e.target.value))}
              className="mt-2 w-full rounded-xl border border-white/15 bg-[#0F1419] px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            >
              {LEVELS.map((l) => (
                <option key={l.id} value={l.id}>
                  Level {l.id} — {l.title}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={!wsConnected}
            onClick={() => onCreateRoom(createLevel)}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-45"
          >
            <Plus className="h-4 w-4" />
            Buat Ruangan Balapan
          </button>
        </div>

        {/* Join by Code */}
        <div className="rounded-2xl border border-white/10 bg-[#161D24] p-6 lg:col-span-4">
          <h2 className="text-lg font-bold text-white">Gabung Kode Ruangan</h2>
          <p className="mt-1 text-xs text-slate-400">
            Masukkan kode ruangan yang dibagikan oleh teman Anda
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (joinCode.trim().length >= 4) onJoinRoom(joinCode.trim().toUpperCase());
            }}
            className="mt-5 space-y-4"
          >
            <input
              type="text"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Contoh: PKR482"
              className="w-full rounded-xl border border-white/15 bg-[#0F1419] px-4 py-3 text-center font-mono-nums text-lg font-bold tracking-widest text-white uppercase focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!wsConnected || joinCode.trim().length < 4}
              className="w-full rounded-xl border border-amber-500/40 bg-amber-500/15 py-3 text-sm font-bold text-amber-300 transition hover:bg-amber-500/25 disabled:opacity-40"
            >
              Masuk ke Ruangan
            </button>
          </form>
        </div>

        {/* Public Active Rooms */}
        <div className="rounded-2xl border border-white/10 bg-[#161D24] p-6 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Ruangan Terbuka</h2>
            <button
              type="button"
              onClick={onRefreshRooms}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
              aria-label="Segarkan daftar ruangan"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {publicRooms.length === 0 ? (
              <div className="rounded-xl border border-white/5 bg-[#0F1419] p-6 text-center">
                <Users className="mx-auto h-7 w-7 text-slate-600" />
                <p className="mt-2 text-xs text-slate-400">
                  Belum ada ruangan terbuka saat ini. Buat ruangan baru untuk memulai!
                </p>
              </div>
            ) : (
              publicRooms.map((r) => (
                <div
                  key={r.code}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0F1419] px-4 py-3"
                >
                  <div>
                    <div className="font-mono-nums text-sm font-bold text-amber-400">
                      {r.code}
                    </div>
                    <div className="text-xs text-slate-400">
                      Host: {r.hostName} · Lv {r.levelId} · {r.playerCount}/4
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJoinRoom(r.code)}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                  >
                    Gabung
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

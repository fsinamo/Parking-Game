import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  BookOpen,
  Car,
  CheckCircle2,
  Compass,
  Play,
  Share2,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import {soundEngine} from './audio/soundEngine';
import {AvatarBadge} from './components/AvatarBadge';
import {AvatarModal} from './components/AvatarModal';
import {GameCanvasView} from './components/GameCanvasView';
import {GaragePanel} from './components/GaragePanel';
import {LeaderboardPanel} from './components/LeaderboardPanel';
import {MultiplayerPanel, PublicRoomSummary} from './components/MultiplayerPanel';
import {OfflineIndicator, PWAInstallButton} from './components/PWAInstallButton';
import {ShareModal} from './components/ShareModal';
import {VehiclePreviewCanvas} from './components/VehiclePreviewSvg';
import {LEVELS} from './data/levels';
import {VEHICLE_SPECS} from './data/vehicles';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {
  ChatMessage,
  GameMode,
  LeaderboardEntry,
  MultiplayerPlayer,
  MultiplayerRoomInfo,
  PlayerProfile,
  ScreenTab,
  VehicleConfig,
} from './types/game';
import {ShareScoreData} from './utils/shareScore';
import {
  flushPendingScores,
  getCompletedCount,
  getTotalStars,
  loadProfile,
  queueOfflineScore,
  saveProfile,
} from './utils/storage';

export default function App() {
  const isOnline = useOnlineStatus();
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [activeTab, setActiveTab] = useState<ScreenTab>('play');
  const [gameMode, setGameMode] = useState<GameMode>('MENU');
  const [activeLevelId, setActiveLevelId] = useState<number>(1);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [shareData, setShareData] = useState<ShareScoreData | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Real-Time WebSocket Multiplayer State
  const wsRef = useRef<WebSocket | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [mpRoom, setMpRoom] = useState<MultiplayerRoomInfo | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [mpError, setMpError] = useState<string | null>(null);
  const opponentsStateRef = useRef<Map<string, MultiplayerPlayer>>(new Map());

  const totalStars = getTotalStars(profile.levelProgress);
  const completedCount = getCompletedCount(profile.levelProgress);

  const updateProfile = useCallback((next: PlayerProfile) => {
    setProfile(next);
    saveProfile(next);
  }, []);

  // Auto-sync queued offline leaderboard scores whenever online
  useEffect(() => {
    if (!isOnline) return;
    flushPendingScores().then((count) => {
      if (count > 0) {
        setSyncNotice(`${count} skor offline berhasil disinkronkan ke Peringkat Global.`);
        setTimeout(() => setSyncNotice(null), 4000);
      }
    });
  }, [isOnline]);

  // Connect WebSocket when entering Multiplayer tab or while in a room
  useEffect(() => {
    if (!isOnline) {
      setWsConnected(false);
      return;
    }
    if (activeTab !== 'multiplayer' && !mpRoom) return;
    if (wsRef.current && wsRef.current.readyState <= WebSocket.OPEN) return;

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      setMpError(null);
      ws.send(JSON.stringify({type: 'room:list'}));
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as {type: string; payload?: unknown};
        if (msg.type === 'room:list') {
          setPublicRooms(msg.payload as PublicRoomSummary[]);
        } else if (msg.type === 'room:joined' || msg.type === 'room:updated') {
          const room = msg.payload as MultiplayerRoomInfo;
          setMpRoom(room);
          setMpError(null);
          for (const p of room.players) {
            opponentsStateRef.current.set(p.id, p);
          }
        } else if (msg.type === 'room:left') {
          setMpRoom(null);
          setChatMessages([]);
          opponentsStateRef.current.clear();
          setGameMode('MENU');
        } else if (msg.type === 'room:error') {
          const err = msg.payload as {message: string};
          setMpError(err.message);
        } else if (msg.type === 'room:chat') {
          const c = msg.payload as ChatMessage;
          setChatMessages((prev) => [...prev.slice(-40), c]);
        } else if (msg.type === 'race:start') {
          const room = msg.payload as MultiplayerRoomInfo;
          setMpRoom(room);
          setActiveLevelId(room.levelId);
          setGameMode('MULTIPLAYER_PLAYING');
        } else if (msg.type === 'player:sync') {
          const sync = msg.payload as Partial<MultiplayerPlayer> & {id: string};
          const existing = opponentsStateRef.current.get(sync.id);
          if (existing) {
            opponentsStateRef.current.set(sync.id, {...existing, ...sync});
          }
        } else if (msg.type === 'race:results') {
          const room = msg.payload as MultiplayerRoomInfo;
          setMpRoom(room);
          setGameMode('MULTIPLAYER_RESULTS');
        }
      } catch {
        // ignore invalid messages
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
      wsRef.current = null;
    };

    return () => {
      // Keep socket alive if actively inside a room; close only if idle
    };
  }, [activeTab, isOnline, mpRoom]);

  const sendWs = useCallback((type: string, payload?: unknown) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({type, payload}));
    }
  }, []);

  const handleStartLevel = (lvlId: number) => {
    soundEngine.unlock();
    setActiveLevelId(lvlId);
    setGameMode('PLAYING');
  };

  const handleStartTutorial = () => {
    soundEngine.unlock();
    setGameMode('TUTORIAL');
  };

  const handleLevelComplete = useCallback(
    async (res: {
      levelId: number;
      score: number;
      stars: number;
      timeSec: number;
      precisionPct: number;
      collisions: number;
    }) => {
      const prev = profile.levelProgress[res.levelId];
      const nextProgress = {
        ...profile.levelProgress,
        [res.levelId]: {
          completed: true,
          bestStars: Math.max(prev?.bestStars ?? 0, res.stars),
          bestScore: Math.max(prev?.bestScore ?? 0, res.score),
          bestTimeSec: prev?.bestTimeSec ? Math.min(prev.bestTimeSec, res.timeSec) : res.timeSec,
          bestPrecision: Math.max(prev?.bestPrecision ?? 0, res.precisionPct),
        },
      };

      const totalScore = Object.values(nextProgress).reduce((s, p) => s + p.bestScore, 0);
      const nextProfile: PlayerProfile = {
        ...profile,
        totalScore,
        levelProgress: nextProgress,
      };
      updateProfile(nextProfile);

      // Submit to Global Leaderboard (or queue if offline!)
      const lbPayload: LeaderboardEntry = {
        id: `${profile.playerId}-${res.levelId}-${Date.now()}`,
        playerId: profile.playerId,
        playerName: profile.playerName,
        avatar: profile.avatar,
        vehicleClass: profile.vehicle.classId,
        paintId: profile.vehicle.paintId,
        levelId: res.levelId,
        score: res.score,
        stars: res.stars,
        timeSec: res.timeSec,
        precisionPct: res.precisionPct,
        createdAt: new Date().toISOString(),
      };

      try {
        const resp = await fetch('/api/leaderboard', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify(lbPayload),
        });
        if (!resp.ok) throw new Error('Offline');
      } catch {
        queueOfflineScore(lbPayload);
      }
    },
    [profile, updateProfile]
  );

  // Active Game / Tutorial / Multiplayer Canvas View
  if (gameMode !== 'MENU') {
    return (
      <>
        <GameCanvasView
          mode={gameMode}
          levelId={activeLevelId}
          profile={profile}
          multiplayerRoom={mpRoom}
          opponentsStateRef={opponentsStateRef}
          onSendMultiplayerState={(state) => sendWs('player:state', state)}
          onSendMultiplayerParked={(parked) => sendWs('player:parked', parked)}
          onLevelComplete={handleLevelComplete}
          onTutorialComplete={() => {
            if (!profile.tutorialCompleted) {
              updateProfile({...profile, tutorialCompleted: true});
            }
          }}
          onExitToMenu={() => {
            if (gameMode === 'MULTIPLAYER_PLAYING' || gameMode === 'MULTIPLAYER_RESULTS') {
              if (mpRoom?.hostId === profile.playerId && gameMode === 'MULTIPLAYER_RESULTS') {
                sendWs('room:rematch');
              } else if (gameMode === 'MULTIPLAYER_PLAYING') {
                sendWs('room:leave');
              }
              setActiveTab('multiplayer');
            }
            setGameMode('MENU');
          }}
          onNextLevel={(nextId) => {
            setActiveLevelId(nextId);
            setGameMode('PLAYING');
          }}
          onOpenShare={(data) => setShareData(data)}
          onToggleSound={() =>
            updateProfile({...profile, soundEnabled: !profile.soundEnabled})
          }
          onChangeTouchStyle={(style) =>
            updateProfile({...profile, touchControlStyle: style})
          }
        />
        {shareData && (
          <ShareModal
            profile={profile}
            data={shareData}
            onClose={() => setShareData(null)}
          />
        )}
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#0F1419] text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0F1419]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('play')}
            className="font-display text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Parkir<span className="text-amber-400">Pro</span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="flex items-center gap-4 overflow-x-auto text-sm font-medium sm:gap-7">
            <button
              type="button"
              onClick={() => setActiveTab('play')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'play'
                  ? 'border-amber-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Arena Parkir
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('garage')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'garage'
                  ? 'border-amber-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Garasi
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('leaderboard')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'leaderboard'
                  ? 'border-amber-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Peringkat
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('multiplayer')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'multiplayer'
                  ? 'border-amber-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Multiplayer
            </button>
          </nav>

          {/* Zone 3: Single Primary Action (Driver Profile & Avatar Trigger) */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setShowAvatarModal(true)}
              className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#161D24] py-1.5 pl-2 pr-3.5 text-left transition hover:border-amber-500/40 whitespace-nowrap shrink-0"
            >
              <AvatarBadge avatar={profile.avatar} size={30} />
              <span className="hidden max-w-[110px] truncate text-xs font-semibold text-white sm:inline">
                {profile.playerName}
              </span>
            </button>
          </div>
        </div>
      </header>

      {syncNotice && (
        <div className="mx-auto mt-4 max-w-7xl px-4 sm:px-6">
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-300">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            {syncNotice}
          </div>
        </div>
      )}

      {/* Main Content Tab Routing */}
      {activeTab === 'play' && (
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          {/* Hero Showcase Split */}
          <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#161D24]">
            <div className="grid items-stretch lg:grid-cols-12">
              <div className="relative z-10 flex flex-col justify-between p-6 sm:p-10 lg:col-span-7">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-amber-400">
                    <span>Simulator Parkir Presisi</span>
                    <span aria-hidden="true">·</span>
                    <span>Kontrol Sentuh & Keyboard</span>
                    <span aria-hidden="true">·</span>
                    <span>Dukungan Offline</span>
                  </div>

                  <h1 className="mt-3 max-w-2xl text-3xl font-extrabold tracking-tight text-white [text-wrap:balance] sm:text-5xl">
                    Kuasai Setiap Sudut Parkir dengan Presisi Penuh
                  </h1>

                  <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                    Uji keterampilan mengemudi Anda melalui 10 arena berjenjang—mulai dari parkir paralel sempit, palang otomatis, lalu lintas aktif, hingga malam berkabut hujan.
                  </p>
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const nextUnfinished =
                        LEVELS.find((l) => !profile.levelProgress[l.id]?.completed)?.id ?? 1;
                      handleStartLevel(profile.tutorialCompleted ? nextUnfinished : 1);
                    }}
                    className="flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-400 whitespace-nowrap"
                  >
                    <Play className="h-4 w-4 fill-slate-950" />
                    {completedCount > 0 ? 'Lanjutkan Bermain' : 'Mulai Level 1'}
                  </button>

                  <button
                    type="button"
                    onClick={handleStartTutorial}
                    className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10 whitespace-nowrap"
                  >
                    <BookOpen className="h-4 w-4 text-sky-400" />
                    {profile.tutorialCompleted ? 'Ulangi Tutorial' : 'Tutorial Interaktif'}
                  </button>

                  <PWAInstallButton />
                </div>
              </div>

              <div className="relative min-h-[240px] overflow-hidden lg:col-span-5">
                <img
                  src="/src/assets/images/hero_parking_aerial_1795836518396.jpg"
                  alt="Pemandangan udara lahan parkir modern ParkirPro"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#161D24] via-[#161D24]/40 to-transparent lg:bg-gradient-to-r lg:from-[#161D24] lg:via-[#161D24]/30 lg:to-transparent" />
                <div className="absolute bottom-4 right-4 rounded-xl border border-white/10 bg-[#0F1419]/85 p-3 backdrop-blur-md">
                  <VehiclePreviewCanvas config={profile.vehicle} width={160} height={84} rotate={-0.18} />
                  <div className="mt-1 text-center text-[11px] font-semibold text-slate-300">
                    {VEHICLE_SPECS[profile.vehicle.classId].name}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Driver Summary Metrics Row */}
          <section className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-[#161D24] p-4">
              <div className="text-xs text-slate-400">Total Bintang</div>
              <div className="mt-1 flex items-center gap-1.5 font-mono-nums text-2xl font-bold text-amber-400">
                <Star className="h-5 w-5 fill-amber-400" />
                {totalStars} / 30
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#161D24] p-4">
              <div className="text-xs text-slate-400">Level Selesai</div>
              <div className="mt-1 font-mono-nums text-2xl font-bold text-white">
                {completedCount} / {LEVELS.length}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#161D24] p-4">
              <div className="text-xs text-slate-400">Akumulasi Skor</div>
              <div className="mt-1 font-mono-nums text-2xl font-bold text-emerald-400">
                {profile.totalScore.toLocaleString('id-ID')}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#161D24] p-4">
              <div className="text-xs text-slate-400">Kendaraan Aktif</div>
              <div className="mt-1 flex items-center justify-between">
                <span className="truncate text-base font-bold text-white">
                  {VEHICLE_SPECS[profile.vehicle.classId].name}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('garage')}
                  className="text-xs font-semibold text-amber-400 hover:underline whitespace-nowrap"
                >
                  Ubah
                </button>
              </div>
            </div>
          </section>

          {/* Interactive First-Time Onboarding Callout */}
          {!profile.tutorialCompleted && (
            <section className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sky-500/30 bg-sky-950/30 p-5">
              <div className="flex items-start gap-3.5">
                <Compass className="mt-0.5 h-6 w-6 shrink-0 text-sky-400" />
                <div>
                  <h2 className="text-base font-bold text-white">
                    Baru pertama kali bermain? Coba Tutorial Interaktif!
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Latihan singkat 4 langkah untuk memahami kemudi Ackermann, rem mundur, dan sensor parkir PDC.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleStartTutorial}
                className="rounded-xl bg-sky-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-400 whitespace-nowrap"
              >
                Mulai Latihan Sekarang
              </button>
            </section>
          )}

          {/* 10 Progressive Levels Grid */}
          <section className="mt-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-white sm:text-2xl">Pilih Arena Tantangan</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Kumpulkan bintang untuk membuka 5 kelas mobil, cat, velg, dan aksesori avatar
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('multiplayer')}
                  className="flex items-center gap-1.5 font-semibold text-amber-400 hover:underline"
                >
                  <Users className="h-4 w-4" />
                  Balapan Multiplayer
                </button>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('garage')}
                  className="flex items-center gap-1.5 font-semibold text-slate-300 hover:text-white"
                >
                  <Car className="h-4 w-4" />
                  Buka Garasi
                </button>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {LEVELS.map((lvl) => {
                const prog = profile.levelProgress[lvl.id];
                const stars = prog?.bestStars ?? 0;

                return (
                  <div
                    key={lvl.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#161D24] p-5 transition hover:border-amber-500/40"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="font-mono-nums font-semibold text-amber-400">
                          Level {lvl.id}
                        </span>
                        <span>{lvl.difficulty}</span>
                      </div>

                      <h3 className="mt-2 text-base font-bold text-white">{lvl.title}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-400 line-clamp-2">
                        {lvl.subtitle}
                      </p>
                    </div>

                    <div className="mt-5 border-t border-white/10 pt-3.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`h-4 w-4 ${
                                s <= stars
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                        {prog?.bestScore ? (
                          <span className="font-mono-nums text-xs font-semibold text-slate-300">
                            {prog.bestScore.toLocaleString('id-ID')}
                          </span>
                        ) : (
                          <span className="font-mono-nums text-xs text-slate-500">
                            Target {lvl.parTimeSec}d
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartLevel(lvl.id)}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
                        >
                          <Play className="h-3.5 w-3.5 fill-slate-950" />
                          Mainkan
                        </button>
                        {prog?.completed && (
                          <button
                            type="button"
                            onClick={() =>
                              setShareData({
                                levelId: lvl.id,
                                levelTitle: lvl.title,
                                score: prog.bestScore,
                                stars: prog.bestStars,
                                timeSec: prog.bestTimeSec,
                                precisionPct: prog.bestPrecision,
                              })
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                            title="Bagikan skor"
                            aria-label="Bagikan skor"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </main>
      )}

      {activeTab === 'garage' && (
        <GaragePanel
          vehicle={profile.vehicle}
          totalStars={totalStars}
          onUpdateVehicle={(vehicle: VehicleConfig) =>
            updateProfile({...profile, vehicle})
          }
        />
      )}

      {activeTab === 'leaderboard' && (
        <LeaderboardPanel
          profile={profile}
          onOpenShare={(data) => setShareData(data)}
        />
      )}

      {activeTab === 'multiplayer' && (
        <MultiplayerPanel
          profile={profile}
          wsConnected={wsConnected}
          room={mpRoom}
          publicRooms={publicRooms}
          chatMessages={chatMessages}
          errorMsg={mpError}
          onRefreshRooms={() => sendWs('room:list')}
          onCreateRoom={(lvlId) =>
            sendWs('room:create', {
              playerId: profile.playerId,
              playerName: profile.playerName,
              avatar: profile.avatar,
              vehicle: profile.vehicle,
              levelId: lvlId,
            })
          }
          onJoinRoom={(code) =>
            sendWs('room:join', {
              code,
              playerId: profile.playerId,
              playerName: profile.playerName,
              avatar: profile.avatar,
              vehicle: profile.vehicle,
            })
          }
          onLeaveRoom={() => sendWs('room:leave')}
          onToggleReady={(ready) => sendWs('room:ready', {ready})}
          onChangeRoomLevel={(lvlId) => sendWs('room:level', {levelId: lvlId})}
          onStartRace={() => sendWs('room:start')}
          onSendChat={(text) => sendWs('room:chat', {text})}
        />
      )}

      {/* Footer */}
      <footer className="mt-16 border-t border-white/10 py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:px-6">
          <div>ParkirPro · Simulator Parkir Kendaraan Realistis</div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleStartTutorial}
              className="hover:text-slate-300"
            >
              Tutorial Interaktif
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('leaderboard')}
              className="flex items-center gap-1 hover:text-slate-300"
            >
              <Trophy className="h-3.5 w-3.5" />
              Peringkat Global
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      {showAvatarModal && (
        <AvatarModal
          profile={profile}
          totalStars={totalStars}
          onUpdateProfile={updateProfile}
          onStartTutorial={handleStartTutorial}
          onClose={() => setShowAvatarModal(false)}
        />
      )}

      {shareData && (
        <ShareModal
          profile={profile}
          data={shareData}
          onClose={() => setShareData(null)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}

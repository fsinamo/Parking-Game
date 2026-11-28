import React from 'react';
import {BookOpen, Lock, Volume2, VolumeX, X} from 'lucide-react';
import {
  AVATAR_BGS,
  AVATAR_FRAMES,
  EXPRESSIONS,
  HAIR_COLORS,
  HAIR_STYLES,
  SKIN_TONES,
} from '../data/avatars';
import {AvatarConfig, PlayerProfile} from '../types/game';
import {AvatarBadge} from './AvatarBadge';
import {PWAInstallButton} from './PWAInstallButton';

interface AvatarModalProps {
  profile: PlayerProfile;
  totalStars: number;
  onUpdateProfile: (next: PlayerProfile) => void;
  onStartTutorial: () => void;
  onClose: () => void;
}

export const AvatarModal: React.FC<AvatarModalProps> = ({
  profile,
  totalStars,
  onUpdateProfile,
  onStartTutorial,
  onClose,
}) => {
  const updateAvatar = (patch: Partial<AvatarConfig>) => {
    onUpdateProfile({
      ...profile,
      avatar: {...profile.avatar, ...patch},
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#161D24] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="text-xl font-bold text-white">Profil & Studio Avatar</h2>
            <p className="text-xs text-slate-400">
              Personalisasi identitas pengemudi Anda untuk papan peringkat dan balapan multiplayer
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-12">
          {/* Left Preview + Name + Quick Prefs */}
          <div className="flex flex-col items-center gap-4 md:col-span-4">
            <AvatarBadge avatar={profile.avatar} size={120} />

            <div className="w-full">
              <label className="block text-xs font-medium text-slate-400" htmlFor="driver-name-input">
                Nama Pengemudi
              </label>
              <input
                id="driver-name-input"
                type="text"
                maxLength={24}
                value={profile.playerName}
                onChange={(e) =>
                  onUpdateProfile({...profile, playerName: e.target.value})
                }
                placeholder="Nama Anda"
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#0F1419] px-3.5 py-2.5 text-sm font-semibold text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="w-full space-y-2 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">Kontrol Sentuh</span>
                <div className="flex rounded-lg bg-[#0F1419] p-0.5">
                  <button
                    type="button"
                    onClick={() => onUpdateProfile({...profile, touchControlStyle: 'wheel'})}
                    className={`rounded-md px-2 py-1 font-medium ${
                      profile.touchControlStyle === 'wheel'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400'
                    }`}
                  >
                    Setir
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateProfile({...profile, touchControlStyle: 'buttons'})}
                    className={`rounded-md px-2 py-1 font-medium ${
                      profile.touchControlStyle === 'buttons'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400'
                    }`}
                  >
                    Tombol
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdateProfile({...profile, soundEnabled: !profile.soundEnabled})
                }
                className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-[#0F1419] px-3 py-2 text-xs font-medium text-slate-200 hover:border-white/20"
              >
                <span>Efek Suara</span>
                {profile.soundEnabled ? (
                  <span className="flex items-center gap-1 text-emerald-400">
                    <Volume2 className="h-3.5 w-3.5" /> Aktif
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-slate-500">
                    <VolumeX className="h-3.5 w-3.5" /> Mati
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartTutorial();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Ulangi Tutorial Interaktif
              </button>

              <div className="flex justify-center pt-1">
                <PWAInstallButton />
              </div>
            </div>
          </div>

          {/* Right Avatar Customization Controls */}
          <div className="space-y-4 md:col-span-8">
            <div>
              <div className="text-xs font-semibold text-slate-300">Warna Kulit</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {SKIN_TONES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    title={s.name}
                    onClick={() => updateAvatar({skinTone: s.hex})}
                    className={`h-8 w-8 rounded-full border-2 transition ${
                      profile.avatar.skinTone === s.hex ? 'border-amber-400 scale-110' : 'border-white/20'
                    }`}
                    style={{backgroundColor: s.hex}}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-300">Gaya Rambut & Penutup Kepala</div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {HAIR_STYLES.map((h) => {
                  const unlocked = totalStars >= h.unlockStars;
                  const active = profile.avatar.hairStyle === h.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => updateAvatar({hairStyle: h.id})}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition ${
                        active
                          ? 'border-amber-500 bg-amber-500/15 text-white'
                          : unlocked
                          ? 'border-white/10 bg-[#0F1419] text-slate-300 hover:border-white/25'
                          : 'cursor-not-allowed border-white/5 bg-[#0F1419]/50 text-slate-500'
                      }`}
                    >
                      <span>{h.name}</span>
                      {!unlocked && (
                        <span className="flex items-center gap-0.5 text-[10px] text-amber-400">
                          <Lock className="h-3 w-3" /> {h.unlockStars}★
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-300">Warna Rambut / Hijab</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {HAIR_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    title={c.name}
                    onClick={() => updateAvatar({hairColor: c.hex})}
                    className={`h-7 w-7 rounded-full border-2 transition ${
                      profile.avatar.hairColor === c.hex ? 'border-amber-400 scale-110' : 'border-white/20'
                    }`}
                    style={{backgroundColor: c.hex}}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-300">Ekspresi & Kacamata</div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {EXPRESSIONS.map((ex) => {
                  const unlocked = totalStars >= ex.unlockStars;
                  const active = profile.avatar.expression === ex.id;
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => updateAvatar({expression: ex.id})}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition ${
                        active
                          ? 'border-amber-500 bg-amber-500/15 text-white'
                          : unlocked
                          ? 'border-white/10 bg-[#0F1419] text-slate-300 hover:border-white/25'
                          : 'cursor-not-allowed border-white/5 bg-[#0F1419]/50 text-slate-500'
                      }`}
                    >
                      <span>{ex.name}</span>
                      {!unlocked && (
                        <span className="text-[10px] text-amber-400">{ex.unlockStars}★</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <div className="text-xs font-semibold text-slate-300">Latar Lencana</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {AVATAR_BGS.map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      title={bg.name}
                      onClick={() => updateAvatar({bgColor: bg.hex})}
                      className={`h-7 w-7 rounded-lg border-2 transition ${
                        profile.avatar.bgColor === bg.hex ? 'border-amber-400 scale-110' : 'border-white/20'
                      }`}
                      style={{backgroundColor: bg.hex}}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300">Bingkai Lencana</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {AVATAR_FRAMES.map((fr) => {
                    const unlocked = totalStars >= fr.unlockStars;
                    const active = profile.avatar.frameId === fr.id;
                    return (
                      <button
                        key={fr.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => updateAvatar({frameId: fr.id})}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                          active
                            ? 'border-amber-500 bg-amber-500/20 text-white'
                            : unlocked
                            ? 'border-white/10 bg-[#0F1419] text-slate-300'
                            : 'cursor-not-allowed border-white/5 bg-[#0F1419]/50 text-slate-500'
                        }`}
                      >
                        {fr.name} {!unlocked && `(${fr.unlockStars}★)`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            Simpan Profil
          </button>
        </div>
      </div>
    </div>
  );
};

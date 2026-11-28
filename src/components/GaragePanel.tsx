import React from 'react';
import {Check, Lock, Star} from 'lucide-react';
import {
  DECAL_OPTIONS,
  HEADLIGHT_OPTIONS,
  PAINT_OPTIONS,
  RIM_OPTIONS,
  VEHICLE_SPECS,
} from '../data/vehicles';
import {VehicleClassId, VehicleConfig} from '../types/game';
import {VehiclePreviewCanvas} from './VehiclePreviewSvg';

interface GaragePanelProps {
  vehicle: VehicleConfig;
  totalStars: number;
  onUpdateVehicle: (next: VehicleConfig) => void;
}

export const GaragePanel: React.FC<GaragePanelProps> = ({
  vehicle,
  totalStars,
  onUpdateVehicle,
}) => {
  const activeSpec = VEHICLE_SPECS[vehicle.classId];
  const vehicleList = Object.values(VEHICLE_SPECS);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left Showroom Preview Card */}
        <div className="lg:col-span-5">
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#161D24]">
            <div className="relative h-64 w-full overflow-hidden sm:h-72">
              <img
                src="/src/assets/images/garage_showroom_bg_1795836518748.jpg"
                alt="Garasi Showroom ParkirPro"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#161D24] via-[#161D24]/30 to-transparent" />
              <div className="absolute inset-0 flex items-center justify-center pt-4">
                <VehiclePreviewCanvas config={vehicle} width={280} height={160} rotate={-0.25} />
              </div>
            </div>

            <div className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-white">{activeSpec.name}</h2>
                  <p className="mt-1 text-sm text-slate-400">{activeSpec.subtitle}</p>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-400">Bintang Anda</div>
                  <div className="flex items-center justify-end gap-1 font-mono-nums text-lg font-bold text-amber-400">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    {totalStars}
                  </div>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-3 gap-4 border-t border-white/10 pt-5 text-sm">
                <div>
                  <div className="text-xs text-slate-400">Kecepatan Maks</div>
                  <div className="mt-0.5 font-mono-nums font-semibold text-white">
                    {Math.round(activeSpec.maxForwardSpeed * 0.22)} km/j
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Sudut Belok</div>
                  <div className="mt-0.5 font-mono-nums font-semibold text-white">
                    {activeSpec.maxSteerDeg}°
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Karakter</div>
                  <div className="mt-0.5 font-semibold text-emerald-400">
                    {activeSpec.handlingLabel}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Customization Options */}
        <div className="space-y-8 lg:col-span-7">
          {/* 1. Model Kendaraan */}
          <section>
            <h3 className="text-base font-bold text-white">1. Pilih Kelas Kendaraan</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Setiap kendaraan memiliki dimensi dan radius putar realistis yang berbeda
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {vehicleList.map((spec) => {
                const unlocked = totalStars >= spec.unlockStars;
                const selected = vehicle.classId === spec.id;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() =>
                      onUpdateVehicle({...vehicle, classId: spec.id as VehicleClassId})
                    }
                    className={`flex items-center justify-between rounded-xl border p-4 text-left transition ${
                      selected
                        ? 'border-amber-500 bg-amber-500/10'
                        : unlocked
                        ? 'border-white/10 bg-[#161D24] hover:border-white/25'
                        : 'cursor-not-allowed border-white/5 bg-[#161D24]/50 opacity-60'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold text-white">{spec.name}</div>
                      <div className="mt-0.5 text-xs text-slate-400">{spec.handlingLabel}</div>
                    </div>
                    {unlocked ? (
                      selected ? (
                        <Check className="h-5 w-5 text-amber-400" />
                      ) : (
                        <span className="text-xs font-medium text-slate-400">Pilih</span>
                      )
                    ) : (
                      <div className="flex items-center gap-1 font-mono-nums text-xs font-semibold text-amber-400">
                        <Lock className="h-3.5 w-3.5" />
                        {spec.unlockStars} ★
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Warna Cat Bodi */}
          <section className="border-t border-white/10 pt-6">
            <h3 className="text-base font-bold text-white">2. Cat & Finis Bodi</h3>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {PAINT_OPTIONS.map((p) => {
                const unlocked = totalStars >= p.unlockStars;
                const selected = vehicle.paintId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onUpdateVehicle({...vehicle, paintId: p.id})}
                    className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                      selected
                        ? 'border-amber-500 bg-amber-500/10'
                        : unlocked
                        ? 'border-white/10 bg-[#161D24] hover:border-white/25'
                        : 'cursor-not-allowed border-white/5 bg-[#161D24]/40 opacity-55'
                    }`}
                  >
                    <span
                      className="h-6 w-6 shrink-0 rounded-full border border-white/20"
                      style={{backgroundColor: p.primary}}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-white">{p.name}</div>
                      {!unlocked && (
                        <div className="font-mono-nums text-[10px] text-amber-400">
                          Butuh {p.unlockStars} ★
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Velg & Decal & Lampu */}
          <div className="grid gap-6 border-t border-white/10 pt-6 sm:grid-cols-2">
            <section>
              <h3 className="text-sm font-bold text-white">3. Gaya Velg</h3>
              <div className="mt-2.5 space-y-2">
                {RIM_OPTIONS.map((r) => {
                  const unlocked = totalStars >= r.unlockStars;
                  const selected = vehicle.rimId === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onUpdateVehicle({...vehicle, rimId: r.id})}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-medium transition ${
                        selected
                          ? 'border-amber-500 bg-amber-500/10 text-white'
                          : unlocked
                          ? 'border-white/10 bg-[#161D24] text-slate-300 hover:border-white/25'
                          : 'cursor-not-allowed border-white/5 bg-[#161D24]/40 text-slate-500'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/30"
                          style={{backgroundColor: r.color}}
                        />
                        {r.name}
                      </span>
                      {!unlocked ? (
                        <span className="font-mono-nums text-[11px] text-amber-400">{r.unlockStars} ★</span>
                      ) : selected ? (
                        <Check className="h-4 w-4 text-amber-400" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            <section>
              <h3 className="text-sm font-bold text-white">4. Stiker & Livery</h3>
              <div className="mt-2.5 space-y-2">
                {DECAL_OPTIONS.map((d) => {
                  const unlocked = totalStars >= d.unlockStars;
                  const selected = vehicle.decalId === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onUpdateVehicle({...vehicle, decalId: d.id})}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-medium transition ${
                        selected
                          ? 'border-amber-500 bg-amber-500/10 text-white'
                          : unlocked
                          ? 'border-white/10 bg-[#161D24] text-slate-300 hover:border-white/25'
                          : 'cursor-not-allowed border-white/5 bg-[#161D24]/40 text-slate-500'
                      }`}
                    >
                      <span>{d.name}</span>
                      {!unlocked ? (
                        <span className="font-mono-nums text-[11px] text-amber-400">{d.unlockStars} ★</span>
                      ) : selected ? (
                        <Check className="h-4 w-4 text-amber-400" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          <section className="border-t border-white/10 pt-6">
            <h3 className="text-sm font-bold text-white">5. Lampu Sorot Malam</h3>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {HEADLIGHT_OPTIONS.map((h) => {
                const unlocked = totalStars >= h.unlockStars;
                const selected = vehicle.headlightId === h.id;
                return (
                  <button
                    key={h.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onUpdateVehicle({...vehicle, headlightId: h.id})}
                    className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition ${
                      selected
                        ? 'border-amber-500 bg-amber-500/10'
                        : unlocked
                        ? 'border-white/10 bg-[#161D24] hover:border-white/25'
                        : 'cursor-not-allowed border-white/5 bg-[#161D24]/40 opacity-55'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{backgroundColor: h.bulbColor}}
                      />
                      <span className="text-xs font-semibold text-white">{h.name}</span>
                    </div>
                    {!unlocked && (
                      <span className="font-mono-nums text-[10px] text-amber-400">
                        Butuh {h.unlockStars} ★
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

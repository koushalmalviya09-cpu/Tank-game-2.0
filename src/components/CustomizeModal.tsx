import React from 'react';
import { Check, Map as MapIcon, Palette, Shield, Wrench, X } from 'lucide-react';
import {
  MAP_OPTIONS,
  TANK_LOADOUTS,
  TANK_PAINTS,
  type MapId,
  type TankLoadoutId,
  type TankPaintId,
} from '../ironjaw/types';

interface CustomizeModalProps {
  open: boolean;
  playerName: string;
  loadoutId: TankLoadoutId;
  paintId: TankPaintId;
  mapId: MapId;
  onNameChange: (name: string) => void;
  onLoadoutChange: (id: TankLoadoutId) => void;
  onPaintChange: (id: TankPaintId) => void;
  onMapChange: (id: MapId) => void;
  onClose: () => void;
}

export const CustomizeModal: React.FC<CustomizeModalProps> = ({
  open,
  playerName,
  loadoutId,
  paintId,
  mapId,
  onNameChange,
  onLoadoutChange,
  onPaintChange,
  onMapChange,
  onClose,
}) => {
  if (!open) return null;

  const activePaint = TANK_PAINTS.find((p) => p.id === paintId) || TANK_PAINTS[0];
  const activeLoadout = TANK_LOADOUTS.find((l) => l.id === loadoutId) || TANK_LOADOUTS[0];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d0e10]/76 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-[#e7e2d5]/20 bg-[#14181a] text-[#f3f0e8] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e7e2d5]/12 px-4 sm:px-5 py-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Wrench className="w-5 h-5 text-[#f59e0b] shrink-0" />
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide truncate">
              Customize Garage
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customization menu"
            className="p-2 rounded-lg text-[#c7c0b2] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Callsign */}
          <div className="space-y-1.5">
            <label
              htmlFor="tr-customize-name"
              className="block text-xs font-bold uppercase tracking-wider text-[#b8b1a3]"
            >
              Commander Name
            </label>
            <input
              id="tr-customize-name"
              type="text"
              maxLength={14}
              value={playerName}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder="Ranger"
              className="w-full rounded-lg border border-[#e7e2d5]/20 bg-[#1d2226] px-3.5 py-2.5 text-sm font-bold text-[#f7f3ea] placeholder:text-[#7e796e] focus:border-[#f59e0b] focus:outline-none"
            />
          </div>

          {/* Battlefield Map */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#b8b1a3]">
              <MapIcon className="w-3.5 h-3.5 text-[#f59e0b]" />
              <span>Battlefield Map</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {MAP_OPTIONS.map((m) => {
                const active = mapId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onMapChange(m.id)}
                    className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#f59e0b] bg-[#2a2419] text-[#fffbeb]'
                        : 'border-[#e7e2d5]/15 bg-[#1b2024] text-[#d9d2c5] hover:border-[#e7e2d5]/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-lg font-extrabold uppercase leading-none">
                        {m.name}
                      </span>
                      {active && <Check className="w-4 h-4 text-[#f59e0b] shrink-0" />}
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-[#aba394]">{m.tagline}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tank Chassis */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#b8b1a3]">
              <span className="flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#f59e0b]" />
                Tank Chassis
              </span>
              <span className="text-[#fcd34d]">{activeLoadout.role}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {TANK_LOADOUTS.map((l) => {
                const active = l.id === loadoutId;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onLoadoutChange(l.id)}
                    className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                      active
                        ? 'border-[#f59e0b] bg-[#2a2419]'
                        : 'border-[#e7e2d5]/15 bg-[#1b2024] hover:border-[#e7e2d5]/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-lg font-extrabold tracking-wide text-[#f7f3ea]">
                        {l.name}
                      </span>
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-black/40 shrink-0"
                        style={{ backgroundColor: active ? activePaint.hullColor : l.hullColor }}
                      />
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-1 text-[11px] tabular-nums text-[#dfd8ca]">
                      <div>
                        <span className="text-[#8e887b] block text-[9px] uppercase">HP</span>
                        {l.maxHp}
                      </div>
                      <div>
                        <span className="text-[#8e887b] block text-[9px] uppercase">DMG</span>
                        {l.damage}
                      </div>
                      <div>
                        <span className="text-[#8e887b] block text-[9px] uppercase">SPD</span>
                        {Math.round(l.speed * 3.1)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Paint Colours */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#b8b1a3]">
              <span className="flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-[#f59e0b]" />
                Tank Paint
              </span>
              <span className="text-[#fcd34d]">{activePaint.name}</span>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
              {TANK_PAINTS.map((p) => {
                const selected = p.id === paintId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onPaintChange(p.id)}
                    title={p.name}
                    aria-label={p.name}
                    className={`h-9 rounded-md border-2 transition-transform cursor-pointer ${
                      selected
                        ? 'scale-105 border-[#fbbf24] ring-2 ring-[#f59e0b]/45'
                        : 'border-white/20 hover:border-white/55'
                    }`}
                    style={{ backgroundColor: p.hullColor }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-[#e7e2d5]/12 px-4 sm:px-5 py-3 shrink-0 bg-[#121619]">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-lg bg-[#f59e0b] text-[#14181a] font-display text-lg font-extrabold uppercase tracking-wider hover:bg-[#fbbf24] transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

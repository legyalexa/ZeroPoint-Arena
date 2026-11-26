import React, { useState } from 'react';
import { Crosshair, RotateCcw, Sliders, X } from 'lucide-react';
import {
  applyQualityPreset,
  CROSSHAIR_COLORS,
  DEFAULT_SETTINGS,
  type GameSettings,
  type QualityPreset,
  type ShadowQuality,
} from '../game/settings.ts';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
}) => {
  const [tab, setTab] = useState<'crosshair' | 'quality'>('crosshair');

  const updateCrosshair = (patch: Partial<GameSettings['crosshair']>) => {
    onChange({
      ...settings,
      crosshair: { ...settings.crosshair, ...patch },
    });
  };

  const updateQuality = (patch: Partial<GameSettings['quality']>) => {
    onChange({
      ...settings,
      quality: { ...settings.quality, ...patch, preset: 'custom' },
    });
  };

  const handlePreset = (preset: Exclude<QualityPreset, 'custom'>) => {
    onChange({
      ...settings,
      quality: applyQualityPreset(preset),
    });
  };

  const ch = settings.crosshair;
  const q = settings.quality;

  return (
    <div className="fixed inset-0 bg-[#0b0e14]/88 flex items-center justify-center z-40 pointer-events-auto p-4">
      <div className="w-full max-w-2xl bg-[#121722] border border-slate-700 rounded-lg overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <h2 className="font-display text-2xl font-bold text-white tracking-wide">
              SETTINGS
            </h2>
            <div className="flex items-center gap-4 text-sm font-medium">
              <button
                type="button"
                onClick={() => setTab('crosshair')}
                className={`flex items-center gap-1.5 pb-1 border-b-2 transition-colors cursor-pointer ${
                  tab === 'crosshair'
                    ? 'text-white border-amber-500'
                    : 'text-slate-400 border-transparent hover:text-slate-200'
                }`}
              >
                <Crosshair className="w-4 h-4" />
                Crosshair
              </button>
              <button
                type="button"
                onClick={() => setTab('quality')}
                className={`flex items-center gap-1.5 pb-1 border-b-2 transition-colors cursor-pointer ${
                  tab === 'quality'
                    ? 'text-white border-amber-500'
                    : 'text-slate-400 border-transparent hover:text-slate-200'
                }`}
              >
                <Sliders className="w-4 h-4" />
                Graphics &amp; Mouse
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded border border-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          {tab === 'crosshair' ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* Live Crosshair Preview */}
              <div className="md:col-span-5 flex flex-col gap-3">
                <div className="flex items-center justify-between text-xs font-mono-num text-slate-400">
                  <span>LIVE PREVIEW</span>
                  <span className={ch.dynamic ? 'text-sky-400' : 'text-emerald-400'}>
                    {ch.dynamic ? 'DYNAMIC' : 'STATIC'}
                  </span>
                </div>
                <div
                  className="relative h-48 rounded border border-slate-700 overflow-hidden flex items-center justify-center"
                  style={{
                    background:
                      'linear-gradient(135deg, #2d343f 0%, #3d4654 48%, #252b34 100%)',
                  }}
                >
                  {/* Subtle tactical grid backdrop */}
                  <div
                    className="absolute inset-0 opacity-20"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
                      backgroundSize: '24px 24px',
                    }}
                  />
                  {/* Preview Reticle */}
                  <div className="relative w-0 h-0">
                    {ch.dot && (
                      <div
                        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                        style={{
                          width: `${Math.max(2, ch.thickness)}px`,
                          height: `${Math.max(2, ch.thickness)}px`,
                          backgroundColor: ch.color,
                          boxShadow: '0 0 2px rgba(0,0,0,0.9)',
                        }}
                      />
                    )}
                    {/* Top */}
                    <div
                      className="absolute -translate-x-1/2"
                      style={{
                        width: `${ch.thickness}px`,
                        height: `${ch.size}px`,
                        bottom: `${ch.gap}px`,
                        backgroundColor: ch.color,
                        boxShadow: '0 0 2px rgba(0,0,0,0.9)',
                      }}
                    />
                    {/* Bottom */}
                    <div
                      className="absolute -translate-x-1/2"
                      style={{
                        width: `${ch.thickness}px`,
                        height: `${ch.size}px`,
                        top: `${ch.gap}px`,
                        backgroundColor: ch.color,
                        boxShadow: '0 0 2px rgba(0,0,0,0.9)',
                      }}
                    />
                    {/* Left */}
                    <div
                      className="absolute -translate-y-1/2"
                      style={{
                        width: `${ch.size}px`,
                        height: `${ch.thickness}px`,
                        right: `${ch.gap}px`,
                        backgroundColor: ch.color,
                        boxShadow: '0 0 2px rgba(0,0,0,0.9)',
                      }}
                    />
                    {/* Right */}
                    <div
                      className="absolute -translate-y-1/2"
                      style={{
                        width: `${ch.size}px`,
                        height: `${ch.thickness}px`,
                        left: `${ch.gap}px`,
                        backgroundColor: ch.color,
                        boxShadow: '0 0 2px rgba(0,0,0,0.9)',
                      }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...settings,
                      crosshair: { ...DEFAULT_SETTINGS.crosshair },
                    })
                  }
                  className="px-3 py-2 bg-[#0b0e14] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 rounded flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Crosshair Defaults
                </button>
              </div>

              {/* Crosshair Controls */}
              <div className="md:col-span-7 flex flex-col gap-4">
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">Reticle Color</div>
                  <div className="flex items-center gap-2.5">
                    {CROSSHAIR_COLORS.map((c) => {
                      const active = ch.color.toLowerCase() === c.value.toLowerCase();
                      return (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() => updateCrosshair({ color: c.value })}
                          title={c.label}
                          className={`w-8 h-8 rounded border-2 transition-transform cursor-pointer ${
                            active
                              ? 'border-white scale-110'
                              : 'border-slate-700 hover:border-slate-500'
                          }`}
                          style={{ backgroundColor: c.value }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Length</span>
                    <span className="font-mono-num text-amber-400">{ch.size}px</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={18}
                    step={1}
                    value={ch.size}
                    onChange={(e) => updateCrosshair({ size: Number(e.target.value) })}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Thickness</span>
                    <span className="font-mono-num text-amber-400">{ch.thickness}px</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={4}
                    step={1}
                    value={ch.thickness}
                    onChange={(e) => updateCrosshair({ thickness: Number(e.target.value) })}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Center Gap</span>
                    <span className="font-mono-num text-amber-400">{ch.gap}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={12}
                    step={1}
                    value={ch.gap}
                    onChange={(e) => updateCrosshair({ gap: Number(e.target.value) })}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="text-xs font-medium text-slate-400 mb-1.5">
                    Crosshair Behavior
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => updateCrosshair({ dynamic: false })}
                      className={`px-3 py-2.5 rounded border text-xs font-semibold transition-colors cursor-pointer ${
                        !ch.dynamic
                          ? 'bg-amber-500/15 border-amber-500 text-white'
                          : 'bg-[#0b0e14] border-slate-800 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      Static Crosshair
                    </button>
                    <button
                      type="button"
                      onClick={() => updateCrosshair({ dynamic: true })}
                      className={`px-3 py-2.5 rounded border text-xs font-semibold transition-colors cursor-pointer ${
                        ch.dynamic
                          ? 'bg-amber-500/15 border-amber-500 text-white'
                          : 'bg-[#0b0e14] border-slate-800 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      Dynamic Spread
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    {!ch.dynamic
                      ? 'Fixed gap & dot — stays locked in place while moving and shooting.'
                      : 'Expands dynamically with movement inaccuracy and firing recoil.'}
                  </p>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => updateCrosshair({ dot: !ch.dot })}
                    className={`w-full px-3 py-2.5 rounded border text-xs font-semibold transition-colors cursor-pointer ${
                      ch.dot
                        ? 'bg-amber-500/15 border-amber-500 text-white'
                        : 'bg-[#0b0e14] border-slate-800 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    Center Dot: {ch.dot ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {/* Quality Presets */}
              <div>
                <div className="text-xs font-medium text-slate-400 mb-2">
                  Graphics Quality Preset
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {(['low', 'medium', 'high'] as const).map((preset) => {
                    const active = q.preset === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handlePreset(preset)}
                        className={`py-2.5 px-3 rounded border text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-500 border-amber-500 text-slate-950'
                            : 'bg-[#0b0e14] border-slate-800 hover:border-slate-600 text-slate-200'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Shadow Map Resolution */}
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">
                    Shadow Map Quality
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'off', label: 'Off' },
                        { id: '1024', label: '1024px' },
                        { id: '2048', label: '2048px' },
                      ] as { id: ShadowQuality; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateQuality({ shadowQuality: opt.id })}
                        className={`py-2 px-2 rounded border text-xs font-mono-num font-semibold cursor-pointer ${
                          q.shadowQuality === opt.id
                            ? 'bg-amber-500/15 border-amber-500 text-white'
                            : 'bg-[#0b0e14] border-slate-800 text-slate-400 hover:border-slate-600'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Render Resolution Scale */}
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">
                    Render Scale
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[0.75, 1.0, 1.5].map((scale) => (
                      <button
                        key={scale}
                        type="button"
                        onClick={() => updateQuality({ resolutionScale: scale })}
                        className={`py-2 px-2 rounded border text-xs font-mono-num font-semibold cursor-pointer ${
                          Math.abs(q.resolutionScale - scale) < 0.01
                            ? 'bg-amber-500/15 border-amber-500 text-white'
                            : 'bg-[#0b0e14] border-slate-800 text-slate-400 hover:border-slate-600'
                        }`}
                      >
                        {scale.toFixed(scale === 1 ? 1 : 2)}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* VFX Toggles */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => updateQuality({ tracers: !q.tracers })}
                  className={`px-3 py-2.5 rounded border text-xs font-semibold transition-colors cursor-pointer ${
                    q.tracers
                      ? 'bg-amber-500/15 border-amber-500 text-white'
                      : 'bg-[#0b0e14] border-slate-800 text-slate-400 hover:border-slate-600'
                  }`}
                >
                  Bullet Tracers: {q.tracers ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => updateQuality({ fog: !q.fog })}
                  className={`px-3 py-2.5 rounded border text-xs font-semibold transition-colors cursor-pointer ${
                    q.fog
                      ? 'bg-amber-500/15 border-amber-500 text-white'
                      : 'bg-[#0b0e14] border-slate-800 text-slate-400 hover:border-slate-600'
                  }`}
                >
                  Atmospheric Fog: {q.fog ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Mouse Sensitivity */}
              <div className="pt-2 border-t border-slate-800">
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300 font-medium">Mouse Aim Sensitivity</span>
                  <span className="font-mono-num text-amber-400 font-bold">
                    {settings.sensitivity.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.5}
                  step={0.05}
                  value={settings.sensitivity}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      sensitivity: Number(e.target.value),
                    })
                  }
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#0e131d] border-t border-slate-800 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            Changes save automatically and apply immediately.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

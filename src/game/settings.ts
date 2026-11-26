export type QualityPreset = 'low' | 'medium' | 'high' | 'custom';
export type ShadowQuality = 'off' | '1024' | '2048';

export interface CrosshairSettings {
  color: string;
  size: number;      // 4..18 px
  thickness: number; // 1..4 px
  gap: number;       // 0..12 px
  dot: boolean;
  dynamic: boolean;
}

export interface QualitySettings {
  preset: QualityPreset;
  shadowQuality: ShadowQuality;
  resolutionScale: number; // 0.75 | 1.0 | 1.5
  tracers: boolean;
  fog: boolean;
}

export interface GameSettings {
  crosshair: CrosshairSettings;
  quality: QualitySettings;
  sensitivity: number; // 0.4..2.5
}

export const CROSSHAIR_COLORS: { label: string; value: string }[] = [
  { label: 'Emerald', value: '#34d399' },
  { label: 'White', value: '#f8fafc' },
  { label: 'Cyan', value: '#22d3ee' },
  { label: 'Amber', value: '#fbbf24' },
  { label: 'Red', value: '#f87171' },
];

export const DEFAULT_SETTINGS: GameSettings = {
  crosshair: {
    color: '#34d399',
    size: 10,
    thickness: 2,
    gap: 4,
    dot: true,
    dynamic: true,
  },
  quality: {
    preset: 'high',
    shadowQuality: '2048',
    resolutionScale: 1.0,
    tracers: true,
    fog: true,
  },
  sensitivity: 1.0,
};

const STORAGE_KEY = 'zeropoint_arena_settings_v1';

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      crosshair: { ...DEFAULT_SETTINGS.crosshair, ...(parsed.crosshair || {}) },
      quality: { ...DEFAULT_SETTINGS.quality, ...(parsed.quality || {}) },
      sensitivity:
        typeof parsed.sensitivity === 'number'
          ? Math.max(0.4, Math.min(2.5, parsed.sensitivity))
          : DEFAULT_SETTINGS.sensitivity,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function applyQualityPreset(preset: Exclude<QualityPreset, 'custom'>): QualitySettings {
  if (preset === 'low') {
    return {
      preset: 'low',
      shadowQuality: 'off',
      resolutionScale: 0.75,
      tracers: true,
      fog: false,
    };
  }
  if (preset === 'medium') {
    return {
      preset: 'medium',
      shadowQuality: '1024',
      resolutionScale: 1.0,
      tracers: true,
      fog: true,
    };
  }
  return {
    preset: 'high',
    shadowQuality: '2048',
    resolutionScale: 1.5,
    tracers: true,
    fog: true,
  };
}

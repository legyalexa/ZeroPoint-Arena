import type { WeaponId } from '../shared/types.ts';
import { WEAPONS } from '../shared/weapons.ts';

export class SpatialAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  updateListener(
    x: number,
    y: number,
    z: number,
    fwdX: number,
    fwdY: number,
    fwdZ: number
  ): void {
    if (!this.ctx) return;
    const listener = this.ctx.listener;
    if (listener.positionX) {
      listener.positionX.value = x;
      listener.positionY.value = y;
      listener.positionZ.value = z;
      listener.forwardX.value = fwdX;
      listener.forwardY.value = fwdY;
      listener.forwardZ.value = fwdZ;
      listener.upX.value = 0;
      listener.upY.value = 1;
      listener.upZ.value = 0;
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.0;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createSpatialOut(pos?: [number, number, number]): AudioNode {
    const ctx = this.ctx!;
    if (!pos) return ctx.destination;

    const panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 4;
    panner.maxDistance = 65;
    panner.rolloffFactor = 1.25;
    panner.positionX.value = pos[0];
    panner.positionY.value = pos[1];
    panner.positionZ.value = pos[2];
    panner.connect(ctx.destination);
    return panner;
  }

  playGunshot(weapon: WeaponId, pos?: [number, number, number], isLocal = false): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const out = this.createSpatialOut(isLocal ? undefined : pos);

    const spec = WEAPONS[weapon];
    const suppressed = Boolean(spec?.suppressed);
    const vol = (isLocal ? 0.36 : 0.45) * (suppressed ? 0.62 : 1.0);

    if (weapon === 'knife') {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(450, now + 0.12);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol * 0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(filter).connect(gain).connect(out);
      src.start(now);
      src.stop(now + 0.13);
      return;
    }

    // Punchy low-end transient oscillator
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    let startFreq = 160;
    let endFreq = 45;
    let duration = 0.18;
    let filterFreq = 2600;

    if (weapon === 'longbow50') {
      startFreq = 215;
      endFreq = 28;
      duration = 0.48;
      filterFreq = 3800;
    } else if (weapon === 'scout7') {
      startFreq = 195;
      endFreq = 36;
      duration = 0.34;
      filterFreq = 3200;
    } else if (spec?.subType === 'shotgun') {
      startFreq = 140;
      endFreq = 30;
      duration = weapon === 'auto12' ? 0.24 : 0.32;
      filterFreq = 1900;
    } else if (spec?.subType === 'lmg') {
      startFreq = 175;
      endFreq = 42;
      duration = 0.20;
      filterFreq = 2900;
    } else if (suppressed) {
      startFreq = 240;
      endFreq = 72;
      duration = 0.11;
      filterFreq = 1850;
    } else if (spec?.subType === 'smg') {
      startFreq = 210;
      endFreq = 60;
      duration = 0.12;
      filterFreq = 3100;
    } else if (weapon === 'deacon50') {
      startFreq = 195;
      endFreq = 38;
      duration = 0.28;
      filterFreq = 3000;
    } else if (spec?.subType === 'pistol') {
      startFreq = 185;
      endFreq = 52;
      duration = 0.14;
      filterFreq = 2400;
    }

    osc.type = suppressed ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration * 0.65);

    oscGain.gain.setValueAtTime(vol * 0.9, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.7);
    osc.connect(oscGain).connect(out);
    osc.start(now);
    osc.stop(now + duration);

    // Ballistic crack noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + duration);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(vol * (suppressed ? 0.65 : 1.0), now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(filter).connect(nGain).connect(out);
    noise.start(now);
    noise.stop(now + duration);
  }

  playFootstep(pos?: [number, number, number], isLocal = false): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const out = this.createSpatialOut(isLocal ? undefined : pos);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    const gain = ctx.createGain();
    const vol = isLocal ? 0.11 : 0.22;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    src.connect(filter).connect(gain).connect(out);
    src.start(now);
    src.stop(now + 0.09);
  }

  playReload(): void {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [0, 0.22].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 640 : 920, now + offset);
      gain.gain.setValueAtTime(0.08, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    });
  }

  playHitConfirm(headshot: boolean, killed: boolean): void {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (headshot) {
      // Crisp metallic helmet dink!
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2150, now);
      osc.frequency.exponentialRampToValueAtTime(1450, now + 0.09);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.05);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    }

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    if (killed) {
      const kOsc = ctx.createOscillator();
      const kGain = ctx.createGain();
      kOsc.type = 'sine';
      kOsc.frequency.setValueAtTime(587.33, now + 0.03);
      kOsc.frequency.setValueAtTime(880, now + 0.08);
      kGain.gain.setValueAtTime(0.14, now + 0.03);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      kOsc.connect(kGain).connect(ctx.destination);
      kOsc.start(now + 0.03);
      kOsc.stop(now + 0.24);
    }
  }

  playScopeZoom(): void {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1320, now);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playBombBeep(pos: [number, number, number], urgent: boolean): void {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const out = this.createSpatialOut(pos);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 3550 : 3050, now);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (urgent ? 0.065 : 0.095));
    osc.connect(gain).connect(out);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playBombPlanted(): void {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [0, 0.11].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(i === 0 ? 1100 : 1480, now + offset);
      gain.gain.setValueAtTime(0.11, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.10);
    });
  }

  playBombDefused(): void {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.14, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.18);
    });
  }
}

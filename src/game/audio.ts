import { WEAPONS } from './constants';
import { EmoteId, EntranceId, WeaponId } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private noiseBuffer: AudioBuffer | null = null;
  private activeEmoteNodes: { oscs: OscillatorNode[]; gain: GainNode } | null = null;
  private activeEntranceNodes: {
    sources: Array<OscillatorNode | AudioBufferSourceNode>;
    gain: GainNode;
  } | null = null;
  private activePlaneNodes: {
    sources: Array<OscillatorNode | AudioBufferSourceNode>;
    gain: GainNode;
  } | null = null;

  public setEnabled(val: boolean) {
    this.enabled = val;
    if (!val) {
      this.stopEmote();
      this.stopEntrance();
      this.stopPlaneAmbience(true);
    }
  }

  public stopEmote() {
    const active = this.activeEmoteNodes;
    if (!active) return;
    this.activeEmoteNodes = null;
    const ctx = this.ctx;
    const now = ctx?.currentTime ?? 0;
    try {
      active.gain.gain.cancelScheduledValues(now);
      active.gain.gain.setValueAtTime(Math.max(0.0001, active.gain.gain.value || 0.0001), now);
      active.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
    } catch {
      // ignore if AudioContext is closed
    }
    for (const osc of active.oscs) {
      try {
        osc.stop(now + 0.025);
      } catch {
        // ignore already stopped oscillator
      }
    }
    window.setTimeout(() => {
      try {
        active.gain.disconnect();
      } catch {
        // ignore
      }
    }, 45);
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 1.0;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public playGunshot(weaponId: WeaponId, volumeScale = 1.0, skinId?: string | null) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const def = WEAPONS[weaponId];

    if (weaponId === 'fists') {
      // Snappy fist whoosh + low thud
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(160, now + 0.09);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.28 * volumeScale, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.1);

      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(155, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);
      oscGain.gain.setValueAtTime(0.26 * volumeScale, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(oscGain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
      return;
    }

    if (weaponId === 'pan' || weaponId === 'bat') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(weaponId === 'pan' ? 540 : 280, now);
      osc.frequency.exponentialRampToValueAtTime(weaponId === 'pan' ? 210 : 95, now + 0.18);
      gain.gain.setValueAtTime(0.35 * volumeScale, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
      return;
    }

    if (def?.category === 'MELEE') {
      // Crisp slash + swoosh for cuchillo / katana / machete / scythe
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(weaponId === 'katana' ? 1450 : 1050, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.32 * volumeScale, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.13);

      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(weaponId === 'katana' ? 520 : 320, now);
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.11);
      oscGain.gain.setValueAtTime(0.24 * volumeScale, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(oscGain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const noiseGain = ctx.createGain();
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';

    let dur = 0.14;
    let freq = 1400;
    let thumpStart = 180;
    let level = 0.28 * volumeScale;

    if (weaponId === 'vss' || weaponId === 'vsk94' || weaponId === 'mac10') {
      // Suppressed crisp snap
      dur = 0.08;
      freq = 2350;
      thumpStart = 140;
      level = 0.18 * volumeScale;
    } else if (weaponId === 'charge_buster') {
      // Futuristic plasma blast
      dur = 0.26;
      freq = 2400;
      thumpStart = 360;
      level = 0.36 * volumeScale;
    } else if (def?.category === 'SMG' || weaponId === 'mini_uzi' || weaponId === 'g18') {
      dur = weaponId === 'mp40' || weaponId === 'vector' ? 0.085 : 0.1;
      freq = weaponId === 'thompson' ? 1550 : 2050;
      thumpStart = 225;
      level = 0.22 * volumeScale;
    } else if (def?.category === 'LMG') {
      dur = 0.16;
      freq = 1120;
      thumpStart = 152;
      level = 0.32 * volumeScale;
    } else if (def?.category === 'SG' || weaponId === 'm1873') {
      dur = weaponId === 'm1887' ? 0.28 : 0.24;
      freq = 850;
      thumpStart = 118;
      level = 0.44 * volumeScale;
    } else if (def?.category === 'SR') {
      dur = weaponId === 'm82b' ? 0.42 : 0.34;
      freq = weaponId === 'm82b' ? 920 : 1150;
      thumpStart = weaponId === 'm82b' ? 78 : 95;
      level = 0.5 * volumeScale;
    } else if (def?.category === 'MARKSMAN') {
      dur = 0.22;
      freq = 1280;
      thumpStart = 132;
      level = 0.36 * volumeScale;
    } else if (weaponId === 'deagle' || weaponId === 'm500' || weaponId === 'm1917') {
      dur = 0.22;
      freq = 1320;
      thumpStart = 138;
      level = 0.38 * volumeScale;
    } else if (weaponId === 'ak47' || weaponId === 'groza' || weaponId === 'parafal') {
      dur = 0.17;
      freq = 1080;
      thumpStart = 148;
      level = 0.34 * volumeScale;
    } else if (weaponId === 'usp') {
      dur = 0.11;
      freq = 1850;
      thumpStart = 210;
      level = 0.25 * volumeScale;
    }

    filter.frequency.setValueAtTime(freq, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + dur);
    filter.Q.value = 0.9;

    noiseGain.gain.setValueAtTime(level, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.frequency.setValueAtTime(thumpStart, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + dur * 0.75);
    oscGain.gain.setValueAtTime(level * 0.9, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.8);

    noise.connect(filter).connect(noiseGain).connect(ctx.destination);
    osc.connect(oscGain).connect(ctx.destination);

    noise.start(now);
    noise.stop(now + dur);
    osc.start(now);
    osc.stop(now + dur);

    // Evolutionary weapon custom acoustic signatures
    if (skinId === 'skin_mp40_cromatica') {
      const chirp = ctx.createOscillator();
      const chirpGain = ctx.createGain();
      chirp.type = 'sawtooth';
      chirp.frequency.setValueAtTime(1680, now);
      chirp.frequency.exponentialRampToValueAtTime(620, now + 0.075);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(980, now);
      chirpGain.gain.setValueAtTime(0.085 * volumeScale, now);
      chirpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      chirp.connect(hp).connect(chirpGain).connect(ctx.destination);
      chirp.start(now);
      chirp.stop(now + 0.085);
    } else if (skinId === 'skin_awm_agujero_negro') {
      // Sub-bass gravitational drop + cosmic shimmer whip
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(148, now);
      sub.frequency.exponentialRampToValueAtTime(30, now + 0.48);
      subGain.gain.setValueAtTime(0.32 * volumeScale, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      sub.connect(subGain).connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.54);

      const whip = ctx.createOscillator();
      const whipGain = ctx.createGain();
      whip.type = 'triangle';
      whip.frequency.setValueAtTime(1240, now + 0.015);
      whip.frequency.exponentialRampToValueAtTime(220, now + 0.34);
      whipGain.gain.setValueAtTime(0.14 * volumeScale, now + 0.015);
      whipGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      whip.connect(whipGain).connect(ctx.destination);
      whip.start(now + 0.015);
      whip.stop(now + 0.38);
    }
  }

  public playHitmarker(headshot: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = headshot ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(headshot ? 1560 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 2350 : 420, now + 0.08);
    gain.gain.setValueAtTime(headshot ? 0.28 : 0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playReload() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.24].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 480 : 720, now + offset);
      gain.gain.setValueAtTime(0.11, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.05);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.06);
    });
  }

  public playGlooDeploy() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.18);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1400;

    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playHeal() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.08);
      gain.gain.setValueAtTime(0.12, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.25);
    });
  }

  public playPickup() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.07);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playFootstep() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.08);
  }

  public playBooyah() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n, now + idx * 0.11);
      gain.gain.setValueAtTime(0.18, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.46);
    });
  }

  public playEmote(emoteId: EmoteId) {
    this.stopEmote();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const emoteBus = ctx.createGain();
    emoteBus.gain.setValueAtTime(1, now);
    emoteBus.connect(ctx.destination);
    const oscs: OscillatorNode[] = [];
    this.activeEmoteNodes = { oscs, gain: emoteBus };
    if (emoteId === 'abismo_cosmico_awm') {
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(140, now + 0.75);
      subOsc.frequency.exponentialRampToValueAtTime(36, now + 1.85);
      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.linearRampToValueAtTime(0.24, now + 0.9);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 2.1);
      subOsc.connect(subGain).connect(emoteBus);
      subOsc.start(now);
      subOsc.stop(now + 2.15);
      oscs.push(subOsc);
    }
    const notes =
      emoteId === 'abismo_cosmico_awm'
        ? [293.66, 440.0, 587.33, 880.0, 1174.66, 1318.51]
        : emoteId === 'cromatico_mp40'
          ? [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51]
          : emoteId === 'ascenso_angelical'
            ? [440, 554.37, 659.25, 880, 1108.73]
            : emoteId === 'booyah'
              ? [523.25, 659.25, 783.99]
              : [587.33, 783.99];
    const step =
      emoteId === 'abismo_cosmico_awm'
        ? 0.18
        : emoteId === 'cromatico_mp40'
          ? 0.14
          : 0.09;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type =
        emoteId === 'abismo_cosmico_awm'
          ? idx >= 3
            ? 'triangle'
            : 'sine'
          : emoteId === 'cromatico_mp40'
            ? idx >= 4
              ? 'sawtooth'
              : 'triangle'
            : emoteId === 'ascenso_angelical'
              ? 'sine'
              : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * step);
      gain.gain.setValueAtTime(
        emoteId === 'cromatico_mp40' || emoteId === 'abismo_cosmico_awm' ? 0.12 : 0.14,
        now + idx * step
      );
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * step + 0.62);
      osc.connect(gain).connect(emoteBus);
      osc.start(now + idx * step);
      osc.stop(now + idx * step + 0.64);
      oscs.push(osc);
    });

    // Extra iconic beat accents for the 6-second evolutionary emotes
    if (emoteId === 'cromatico_mp40') {
      const burstTimes = [3.85, 4.02, 4.19, 4.36, 4.53];
      for (const bt of burstTimes) {
        const snap = ctx.createOscillator();
        const sg = ctx.createGain();
        snap.type = 'triangle';
        snap.frequency.setValueAtTime(1520, now + bt);
        snap.frequency.exponentialRampToValueAtTime(420, now + bt + 0.09);
        sg.gain.setValueAtTime(0.11, now + bt);
        sg.gain.exponentialRampToValueAtTime(0.001, now + bt + 0.1);
        snap.connect(sg).connect(emoteBus);
        snap.start(now + bt);
        snap.stop(now + bt + 0.11);
        oscs.push(snap);
      }
    } else if (emoteId === 'abismo_cosmico_awm') {
      const chord = [146.83, 220.0, 293.66, 349.23];
      for (const freq of chord) {
        const pad = ctx.createOscillator();
        const pg = ctx.createGain();
        pad.type = 'sine';
        pad.frequency.setValueAtTime(freq, now + 1.15);
        pg.gain.setValueAtTime(0.001, now + 1.15);
        pg.gain.linearRampToValueAtTime(0.06, now + 1.65);
        pg.gain.exponentialRampToValueAtTime(0.001, now + 3.4);
        pad.connect(pg).connect(emoteBus);
        pad.start(now + 1.15);
        pad.stop(now + 3.45);
        oscs.push(pad);
      }
    }
  }

  public playEvoTierSwitch(level = 7) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const baseFreq = 420 + Math.max(1, Math.min(7, level)) * 95;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.32, now + 0.12);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playChromaticKill() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 783.99, 1046.5, 1567.98];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx >= 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      gain.gain.setValueAtTime(0.14, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.47);
    });
  }

  public playBlackHoleKill() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(165, now);
    subOsc.frequency.exponentialRampToValueAtTime(38, now + 0.48);
    subGain.gain.setValueAtTime(0.24, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    subOsc.connect(subGain).connect(ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 0.54);

    const chimes = [440, 659.25, 987.77, 1318.51];
    chimes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.12, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.46);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.48);
    });
  }

  public playKnockdown() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punchy double descending tone (Free Fire knockdown cue)
    const freqs = [
      { start: 680, end: 290, offset: 0, dur: 0.14, level: 0.22 },
      { start: 420, end: 130, offset: 0.07, dur: 0.22, level: 0.26 },
    ];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f.start, now + f.offset);
      osc.frequency.exponentialRampToValueAtTime(f.end, now + f.offset + f.dur);
      gain.gain.setValueAtTime(f.level, now + f.offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + f.offset + f.dur + 0.02);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + f.offset);
      osc.stop(now + f.offset + f.dur + 0.03);
    }
  }

  public playFinisherStart() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Tight metallic rush whoosh
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + 0.26);
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.32);

    const riser = ctx.createOscillator();
    const riserGain = ctx.createGain();
    riser.type = 'sawtooth';
    riser.frequency.setValueAtTime(150, now);
    riser.frequency.exponentialRampToValueAtTime(340, now + 0.24);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    riserGain.gain.setValueAtTime(0.09, now);
    riserGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    riser.connect(lp).connect(riserGain).connect(ctx.destination);
    riser.start(now);
    riser.stop(now + 0.28);
  }

  public playFinisherImpact() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Deep kinetic shockwave thump
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(170, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.36);
    subGain.gain.setValueAtTime(0.42, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    sub.connect(subGain).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.42);

    // Crisp slam crack
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1900, now);
    hp.frequency.exponentialRampToValueAtTime(320, now + 0.22);
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.36, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    crack.connect(hp).connect(crackGain).connect(ctx.destination);
    crack.start(now);
    crack.stop(now + 0.26);

    // Elimination confirmation chime (red-gold accent)
    [587.33, 880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + 0.04 + idx * 0.05);
      gain.gain.setValueAtTime(0.14, now + 0.04 + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32 + idx * 0.05);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + 0.04 + idx * 0.05);
      osc.stop(now + 0.34 + idx * 0.05);
    });
  }

  public stopEntrance() {
    const active = this.activeEntranceNodes;
    if (!active) return;
    this.activeEntranceNodes = null;
    const now = this.ctx?.currentTime ?? 0;
    try {
      active.gain.gain.cancelScheduledValues(now);
      active.gain.gain.setValueAtTime(Math.max(0.0001, active.gain.gain.value || 0.0001), now);
      active.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    } catch {
      // ignore if AudioContext is closed
    }
    for (const src of active.sources) {
      try {
        src.stop(now + 0.05);
      } catch {
        // ignore already stopped node
      }
    }
    window.setTimeout(() => {
      try {
        active.gain.disconnect();
      } catch {
        // ignore
      }
    }, 80);
  }

  public playEntrance(_id: EntranceId) {
    this.stopEntrance();
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.85, now);
    master.connect(ctx.destination);
    const sources: Array<OscillatorNode | AudioBufferSourceNode> = [];
    this.activeEntranceNodes = { sources, gain: master };

    // 1. Icy skate-blade wind whoosh sweeping through 0.0s -> 2.85s
    const whoosh = ctx.createBufferSource();
    whoosh.buffer = this.noiseBuffer;
    whoosh.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(2.6, now);
    bp.frequency.setValueAtTime(620, now);
    bp.frequency.exponentialRampToValueAtTime(2400, now + 1.05);
    bp.frequency.exponentialRampToValueAtTime(1150, now + 1.75);
    bp.frequency.exponentialRampToValueAtTime(3400, now + 2.85);
    const whooshGain = ctx.createGain();
    whooshGain.gain.setValueAtTime(0.001, now);
    whooshGain.gain.linearRampToValueAtTime(0.16, now + 0.25);
    whooshGain.gain.setValueAtTime(0.14, now + 1.9);
    whooshGain.gain.exponentialRampToValueAtTime(0.001, now + 3.05);
    whoosh.connect(bp).connect(whooshGain).connect(master);
    whoosh.start(now);
    whoosh.stop(now + 3.1);
    sources.push(whoosh);

    // 2. Ascending crystalline frost shimmer sweep (soaring arc)
    const sweepNotes = [587.33, 880, 1174.66, 1567.98, 2093.0];
    sweepNotes.forEach((freq, idx) => {
      const start = now + 0.55 + idx * 0.42;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.04, start + 0.45);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.055, start + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0008, start + 0.52);
      osc.connect(g).connect(master);
      osc.start(start);
      osc.stop(start + 0.54);
      sources.push(osc);
    });

    // 3. Prism shatter crackle at apex dive (2.98s)
    const shatterAt = now + 2.98;
    const shatter = ctx.createBufferSource();
    shatter.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2200, shatterAt);
    const shatterGain = ctx.createGain();
    shatterGain.gain.setValueAtTime(0.001, shatterAt);
    shatterGain.gain.linearRampToValueAtTime(0.24, shatterAt + 0.03);
    shatterGain.gain.exponentialRampToValueAtTime(0.001, shatterAt + 0.46);
    shatter.connect(hp).connect(shatterGain).connect(master);
    shatter.start(shatterAt);
    shatter.stop(shatterAt + 0.48);
    sources.push(shatter);

    // 4. Deep sub-bass + frosty slam impact at landing (3.44s)
    const hitAt = now + 3.44;
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, hitAt);
    sub.frequency.exponentialRampToValueAtTime(34, hitAt + 0.62);
    subGain.gain.setValueAtTime(0.001, hitAt);
    subGain.gain.linearRampToValueAtTime(0.38, hitAt + 0.02);
    subGain.gain.exponentialRampToValueAtTime(0.001, hitAt + 0.72);
    sub.connect(subGain).connect(master);
    sub.start(hitAt);
    sub.stop(hitAt + 0.75);
    sources.push(sub);

    const frostSlam = ctx.createBufferSource();
    frostSlam.buffer = this.noiseBuffer;
    const slamFilter = ctx.createBiquadFilter();
    slamFilter.type = 'bandpass';
    slamFilter.frequency.setValueAtTime(1750, hitAt);
    slamFilter.frequency.exponentialRampToValueAtTime(280, hitAt + 0.42);
    const slamGain = ctx.createGain();
    slamGain.gain.setValueAtTime(0.001, hitAt);
    slamGain.gain.linearRampToValueAtTime(0.28, hitAt + 0.02);
    slamGain.gain.exponentialRampToValueAtTime(0.001, hitAt + 0.48);
    frostSlam.connect(slamFilter).connect(slamGain).connect(master);
    frostSlam.start(hitAt);
    frostSlam.stop(hitAt + 0.5);
    sources.push(frostSlam);

    // 5. Glistening crystal spike chimes during heroic rise (4.12s -> 5.65s)
    const chimes = [1046.5, 1318.51, 1567.98, 2093.0, 2637.02];
    chimes.forEach((freq, idx) => {
      const start = now + 4.12 + idx * 0.14;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.07, start + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, start + 0.92);
      osc.connect(g).connect(master);
      osc.start(start);
      osc.stop(start + 0.95);
      sources.push(osc);
    });

    window.setTimeout(() => {
      if (this.activeEntranceNodes?.gain === master) {
        this.activeEntranceNodes = null;
        try {
          master.disconnect();
        } catch {
          // ignore
        }
      }
    }, 6050);
  }

  public playClashRoundStart() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === notes.length - 1 ? 'sawtooth' : 'triangle';
      const t0 = now + idx * 0.055;
      const dur = idx === notes.length - 1 ? 0.34 : 0.16;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(idx === notes.length - 1 ? 0.09 : 0.11, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    });
  }

  public startPlaneAmbience() {
    if (this.activePlaneNodes) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.06, now + 0.65);
    master.connect(ctx.destination);

    const sources: Array<OscillatorNode | AudioBufferSourceNode> = [];

    // Warm low-fatigue twin turboprop drone
    const freqs = [54, 81, 108.6];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      osc.type = idx === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(idx === 0 ? 150 : 210, now);
      g.gain.setValueAtTime(idx === 0 ? 0.42 : idx === 1 ? 0.16 : 0.08, now);
      osc.connect(lp).connect(g).connect(master);
      osc.start(now);
      sources.push(osc);
    });

    // Soft filtered cabin/slipstream rush
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      noise.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(190, now);
      bp.Q.setValueAtTime(0.7, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.28, now);
      noise.connect(bp).connect(ng).connect(master);
      noise.start(now);
      sources.push(noise);
    }

    this.activePlaneNodes = { sources, gain: master };
  }

  public stopPlaneAmbience(cancelSpeech = true) {
    if (cancelSpeech && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speech synthesis cancellation errors
      }
    }
    const active = this.activePlaneNodes;
    if (!active) return;
    this.activePlaneNodes = null;
    const ctx = this.ctx;
    const now = ctx?.currentTime ?? 0;
    try {
      active.gain.gain.cancelScheduledValues(now);
      active.gain.gain.setValueAtTime(Math.max(0.0001, active.gain.gain.value || 0.0001), now);
      active.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    } catch {
      // ignore if AudioContext is closed
    }
    for (const src of active.sources) {
      try {
        src.stop(now + 0.2);
      } catch {
        // ignore already stopped source
      }
    }
    window.setTimeout(() => {
      try {
        active.gain.disconnect();
      } catch {
        // ignore
      }
    }, 240);
  }

  public playBrBoardingStart() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392.0, 523.25, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.085, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.36);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.38);
    });
  }

  public playBrCountdownTick(secLeft: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const isFinal = secLeft <= 1;
    osc.type = isFinal ? 'sawtooth' : 'triangle';
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(isFinal ? 2200 : 1600, now);
    osc.frequency.setValueAtTime(isFinal ? 987.77 : 740, now);
    osc.frequency.exponentialRampToValueAtTime(isFinal ? 1046.5 : 680, now + 0.11);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isFinal ? 0.11 : 0.075, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);
    osc.connect(lp).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playBrDropLaunch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Energetic Free Fire-style launch chord & brassy sweep
    const notes = [293.66, 440, 587.33, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = idx >= 2 ? 'sawtooth' : 'triangle';
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, now + idx * 0.055);
      lp.frequency.exponentialRampToValueAtTime(2800, now + idx * 0.055 + 0.28);
      const t0 = now + idx * 0.055;
      const dur = idx === notes.length - 1 ? 0.72 : 0.42;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(idx >= 2 ? 0.075 : 0.095, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      osc.connect(lp).connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.04);
    });

    // Rear cargo ramp hydraulic depressurization whoosh
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(260, now);
      bp.frequency.exponentialRampToValueAtTime(1150, now + 0.45);
      bp.frequency.exponentialRampToValueAtTime(340, now + 0.85);
      bp.Q.setValueAtTime(1.1, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.11, now + 0.16);
      ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.88);
      noise.connect(bp).connect(ng).connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.9);
    }
  }

  public playPlaneJumpWhoosh() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, now);
    bp.frequency.exponentialRampToValueAtTime(300, now + 0.52);
    bp.Q.setValueAtTime(0.9, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.14, now + 0.05);
    ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.55);
    noise.connect(bp).connect(ng).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.58);
  }

  public speakBrTagline() {
    if (!this.enabled || typeof window === 'undefined') return;
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance('Battle Royale, es tu estilo de la batalla');
      utterance.lang = 'es-MX';
      utterance.rate = 1.02;
      utterance.pitch = 0.96;
      utterance.volume = 0.92;
      const voices = synth.getVoices();
      const spanishVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('es-mx')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('es-419')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('es-es')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('es'));
      if (spanishVoice) utterance.voice = spanishVoice;
      synth.speak(utterance);
    } catch {
      // ignore if speech synthesis is unavailable or blocked
    }
  }

  public playScopeToggle(opening: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    if (opening) {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.048);
    } else {
      osc.frequency.setValueAtTime(860, now);
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.042);
    }
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.055);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  private themeMusicTimer: number | null = null;
  private activeMusicTheme: string | null = null;
  private musicStep = 0;

  public stopThemeMusic() {
    if (this.themeMusicTimer !== null) {
      window.clearInterval(this.themeMusicTimer);
      this.themeMusicTimer = null;
    }
    this.activeMusicTheme = null;
  }

  public startThemeMusic(theme: 'none' | 'navidad' | 'halloween' | 'verano' | 'cyberpunk', enabled: boolean) {
    if (!enabled || theme === 'none') {
      this.stopThemeMusic();
      return;
    }
    if (this.activeMusicTheme === theme && this.themeMusicTimer !== null) return;
    this.stopThemeMusic();
    this.activeMusicTheme = theme;
    this.musicStep = 0;

    // Frequencies for festive melodies (zero external audio files needed)
    const melodies: Record<string, number[]> = {
      // Jingle-bell inspired festive celesta motif
      navidad: [659.25, 659.25, 659.25, 0, 659.25, 659.25, 659.25, 0, 659.25, 783.99, 523.25, 587.33, 659.25, 0, 0, 0, 698.46, 698.46, 698.46, 698.46, 698.46, 659.25, 659.25, 659.25, 587.33, 587.33, 659.25, 587.33, 783.99, 0, 0, 0],
      halloween: [220, 261.63, 311.13, 261.63, 207.65, 246.94, 311.13, 246.94],
      verano: [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880, 783.99],
      cyberpunk: [146.83, 146.83, 220, 196, 146.83, 261.63, 220, 174.61],
    };
    const notes = melodies[theme] ?? melodies['navidad'];
    const tempoMs = theme === 'navidad' ? 280 : theme === 'cyberpunk' ? 210 : 320;
    const wave: OscillatorType =
      theme === 'navidad' ? 'sine' : theme === 'halloween' ? 'triangle' : theme === 'verano' ? 'triangle' : 'sawtooth';

    this.themeMusicTimer = window.setInterval(() => {
      if (!this.enabled) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const freq = notes[this.musicStep % notes.length];
      this.musicStep++;
      if (!freq || freq <= 0) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(theme === 'cyberpunk' ? 0.012 : 0.018, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (tempoMs / 1000) * 0.92);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + tempoMs / 1000);
    }, tempoMs);
  }
}

export const soundEngine = new SoundEngine();

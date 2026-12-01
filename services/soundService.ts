/**
 * Browser Web Audio API Sound Synthesizer
 * Plays high-fidelity municipal audio cues directly via AudioContext:
 * 1. Swachhata Dump Truck Arrival Horn & Musical Whistle ("Swachh Bharat Gaadi Aaya" melodic chime)
 * 2. 500m Geofence Alert Bell
 * 3. Emergency SOS Dispatch Priority Siren
 */
import { hapticService } from './hapticService';

class SoundService {
  private ctx: AudioContext | null = null;

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Play the classic Swachhata Municipal Garbage Van Arrival Horn & Whistle Chime
   * Generates a bright, friendly 5-note brass fanfare and whistle sound.
   */
  playSwachhataTruckHorn() {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Melodic notes for the iconic clean India arrival theme (C5, E5, G5, A5, C6)
    const melody = [
      { freq: 523.25, time: 0.00, dur: 0.18 }, // C5
      { freq: 659.25, time: 0.18, dur: 0.18 }, // E5
      { freq: 783.99, time: 0.36, dur: 0.22 }, // G5
      { freq: 880.00, time: 0.58, dur: 0.22 }, // A5
      { freq: 1046.50, time: 0.80, dur: 0.55 }, // C6
      // Whistle response (twin pulses)
      { freq: 1567.98, time: 1.40, dur: 0.15 },
      { freq: 1567.98, time: 1.62, dur: 0.25 },
    ];

    melody.forEach((note) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = note.freq > 1200 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(note.freq, now + note.time);

      gain.gain.setValueAtTime(0.001, now + note.time);
      gain.gain.exponentialRampToValueAtTime(0.35, now + note.time + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + note.time + note.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + note.time);
      osc.stop(now + note.time + note.dur);
    });
  }

  /**
   * 500m Geofence Alert Bell (Double chime brass strike)
   */
  play500mAlertBell() {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const strikes = [0.0, 0.28];

    strikes.forEach((startTime) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';

      // Harmonic bell overtone
      osc1.frequency.setValueAtTime(987.77, now + startTime); // B5
      osc2.frequency.setValueAtTime(1975.53, now + startTime); // B6

      gain.gain.setValueAtTime(0.001, now + startTime);
      gain.gain.exponentialRampToValueAtTime(0.4, now + startTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startTime + 0.6);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now + startTime);
      osc2.start(now + startTime);
      osc1.stop(now + startTime + 0.65);
      osc2.stop(now + startTime + 0.65);
    });
  }

  /**
   * Automatic 3-minute municipal dump truck bell chime.
   * Generates a 4-ring rhythmic brass bell sequence ("Ting-Ting-Ting-Ting") mimicking the municipal waste vehicle bell.
   */
  playDumpTruckRingBell() {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const strikes = [0.0, 0.22, 0.44, 0.66];

    strikes.forEach((startTime, idx) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';

      const baseFreq = idx % 2 === 0 ? 1174.66 : 1318.51; // D6 or E6
      osc1.frequency.setValueAtTime(baseFreq, now + startTime);
      osc2.frequency.setValueAtTime(baseFreq * 2.75, now + startTime);

      gain.gain.setValueAtTime(0.001, now + startTime);
      gain.gain.exponentialRampToValueAtTime(0.38, now + startTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startTime + 0.45);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now + startTime);
      osc2.start(now + startTime);
      osc1.stop(now + startTime + 0.5);
      osc2.stop(now + startTime + 0.5);
    });
  }

  /**
   * High-Priority Municipal SOS Emergency Call Dispatch Siren
   */
  playEmergencySiren() {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(650, now);
    osc.frequency.linearRampToValueAtTime(950, now + 0.35);
    osc.frequency.linearRampToValueAtTime(650, now + 0.7);
    osc.frequency.linearRampToValueAtTime(950, now + 1.05);
    osc.frequency.linearRampToValueAtTime(650, now + 1.4);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.25, now + 0.05);
    gain.gain.linearRampToValueAtTime(0.25, now + 1.3);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 1.55);
  }

  /**
   * Pleasant success confirmation chime (Two-note rising major chord)
   */
  playSuccess() {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [
      { freq: 587.33, time: 0.0, dur: 0.18 }, // D5
      { freq: 880.00, time: 0.15, dur: 0.35 }, // A5
    ];

    notes.forEach((note) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.time);

      gain.gain.setValueAtTime(0.001, now + note.time);
      gain.gain.exponentialRampToValueAtTime(0.28, now + note.time + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.time + note.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + note.time);
      osc.stop(now + note.time + note.dur);
    });
  }

  /**
   * Alert / notification chime
   */
  playAlert() {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.25);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.3, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.3);
  }

  /**
   * Trigger device haptic vibration if supported by the browser/Android WebView.
   */
  triggerHaptic(pattern: number | number[] = 40): boolean {
    return hapticService.trigger(pattern, 2);
  }

  /**
   * Subtle escalating tactile pulse + audio tick while holding SOS broadcast button.
   */
  playSosHoldTick(progressPct: number) {
    hapticService.sosTick(progressPct);
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    const freq = 320 + Math.min(100, Math.max(0, progressPct)) * 4.2;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /**
   * Strong triple-burst confirmation haptic + emergency siren upon SOS activation.
   */
  playSosConfirmedHaptic() {
    hapticService.sosAlert();
    this.playEmergencySiren();
  }

  /**
   * Warm Indian carrier-style dual-tone ringback tone (400Hz + 450Hz) for outbound Saarthi VoIP calls.
   */
  playCallRingbackTone() {
    const ctx = this.getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bursts = [
      { start: 0.0, dur: 0.36 },
      { start: 0.56, dur: 0.36 }
    ];
    bursts.forEach((b) => {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      o1.type = 'sine';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(400, now + b.start);
      o2.frequency.setValueAtTime(450, now + b.start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now + b.start);

      gain.gain.setValueAtTime(0.001, now + b.start);
      gain.gain.linearRampToValueAtTime(0.11, now + b.start + 0.04);
      gain.gain.linearRampToValueAtTime(0.11, now + b.start + b.dur - 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + b.start + b.dur);

      o1.connect(filter);
      o2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      o1.start(now + b.start);
      o2.start(now + b.start);
      o1.stop(now + b.start + b.dur + 0.02);
      o2.stop(now + b.start + b.dur + 0.02);
    });
  }

  /**
   * Crystal studio chord chime played when VoIP call connects.
   */
  playCallConnectedChime() {
    const ctx = this.getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [
      { freq: 523.25, time: 0.0, dur: 0.16 },  // C5
      { freq: 659.25, time: 0.09, dur: 0.18 }, // E5
      { freq: 783.99, time: 0.18, dur: 0.28 }, // G5
      { freq: 1046.5, time: 0.27, dur: 0.42 }  // C6
    ];
    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.time);
      gain.gain.setValueAtTime(0.001, now + n.time);
      gain.gain.exponentialRampToValueAtTime(0.18, now + n.time + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + n.time + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.time);
      osc.stop(now + n.time + n.dur + 0.02);
    });
  }

  /**
   * Gentle descending tone on VoIP hangup.
   */
  playCallEndedTone() {
    const ctx = this.getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [
      { freq: 587.33, time: 0.0, dur: 0.14 },
      { freq: 440.0, time: 0.14, dur: 0.24 }
    ];
    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.time);
      gain.gain.setValueAtTime(0.001, now + n.time);
      gain.gain.exponentialRampToValueAtTime(0.16, now + n.time + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + n.time + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.time);
      osc.stop(now + n.time + n.dur + 0.02);
    });
  }

  /**
   * Crisp confirmation chime for Saarthi Voice Commands & Toner presets.
   */
  playVoiceCommandAckTone(preset: 'warm_saarthi' | 'studio_hd' | 'crisp_dispatch' = 'studio_hd') {
    const ctx = this.getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord =
      preset === 'warm_saarthi'
        ? [440, 554.37, 659.25]
        : preset === 'crisp_dispatch'
        ? [659.25, 880, 1174.66]
        : [523.25, 783.99, 1046.5];

    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = preset === 'warm_saarthi' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(preset === 'warm_saarthi' ? 1600 : 3200, now + idx * 0.06);

      gain.gain.setValueAtTime(0.001, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.06 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.06 + 0.28);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.3);
    });
  }

  /**
   * Subtle crystal confirmation ping + tactile pulse played when a voice-initiated worker booking succeeds.
   */
  playVoiceBookingPing() {
    hapticService.bookingSuccess();
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes = [
        { freq: 987.77, delay: 0.0, dur: 0.16, peak: 0.12 },
        { freq: 1318.51, delay: 0.08, dur: 0.28, peak: 0.14 }
      ];
      notes.forEach((n) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.delay);
        gain.gain.setValueAtTime(0.0008, now + n.delay);
        gain.gain.exponentialRampToValueAtTime(n.peak, now + n.delay + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0004, now + n.delay + n.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.delay);
        osc.stop(now + n.delay + n.dur + 0.02);
      });
    } catch {
      // ignore audio context errors silently
    }
  }
}

export type VoiceTonerPreset = 'warm_saarthi' | 'studio_hd' | 'crisp_dispatch';

export const soundService = new SoundService();

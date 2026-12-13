import { CONFIG } from '../config/index.js';

/**
 * Web Audio synthesizer + siren oscillator.
 * @module services/AudioController
 */
export class AudioController {
  /**
   * @param {import('../core/EventBus.js').EventBus} bus
   * @param {import('../core/StorageService.js').StorageService} storage
   */
  constructor(bus, storage) {
    this.bus = bus;
    this.storage = storage;
    /** @type {AudioContext|null} */
    this.ctx = null;
    this.muted = this.storage.get(CONFIG.STORAGE_KEYS.MUTED, 'false') === 'true';
    this.sirenPhase = 0;
    this.lastSirenCycle = -1;
    this.toneFlip = false;
  }

  #ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.storage.set(CONFIG.STORAGE_KEYS.MUTED, String(this.muted));
    if (this.muted) this.stopAll();
    this.bus.emit('audio:muteChanged', this.muted);
    return this.muted;
  }

  stopAll() {
    this.sirenPhase = 0;
    this.lastSirenCycle = -1;
  }

  #playTone({ freqStart, freqEnd, duration, type = 'sine', gain = 0.08 }) {
    if (this.muted) return;
    this.#ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
    }

    amp.gain.setValueAtTime(0.001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  /** @param {number} [timeScale=1.0] */
  playFlap(timeScale = 1.0) {
    const pitchFactor = 0.78 + 0.22 * timeScale;
    this.#playTone({
      freqStart: 420 * pitchFactor,
      freqEnd: 680 * pitchFactor,
      duration: 0.09,
      type: 'triangle',
      gain: 0.07
    });
  }

  playScore() {
    this.#playTone({ freqStart: 780, freqEnd: 1040, duration: 0.12, type: 'sine', gain: 0.07 });
  }

  playCrash() {
    this.stopAll();
    this.#playTone({ freqStart: 220, freqEnd: 65, duration: 0.34, type: 'sawtooth', gain: 0.11 });
  }

  /**
   * @param {boolean} isDanger
   * @param {number} dt
   * @param {number} [severity=0]
   */
  updateSiren(isDanger, dt, severity = 0) {
    if (!isDanger || this.muted) {
      if (!isDanger) this.stopAll();
      return;
    }
    const hz = CONFIG.SIREN.MIN_HZ + severity * (CONFIG.SIREN.MAX_HZ - CONFIG.SIREN.MIN_HZ);
    this.sirenPhase += dt * hz * Math.PI * 2;

    const cycle = Math.floor(this.sirenPhase / (Math.PI * 2));
    if (cycle !== this.lastSirenCycle) {
      this.lastSirenCycle = cycle;
      this.toneFlip = !this.toneFlip;
      const freq = this.toneFlip ? CONFIG.SIREN.FREQ_HIGH : CONFIG.SIREN.FREQ_LOW;
      this.#playTone({ freqStart: freq, freqEnd: freq * 0.96, duration: 0.14, type: 'triangle', gain: 0.055 });
    }
  }
}
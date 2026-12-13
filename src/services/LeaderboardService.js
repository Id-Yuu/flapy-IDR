import { CONFIG } from '../config/index.js';

const MAX_ENTRIES = 50;

/**
 * Local leaderboard persistence.
 * Stores an array of entries sorted ascending by peakRate (lower = stronger Rupiah = better).
 * Tie-breaker: higher score = better; then newer timestamp.
 * @module services/LeaderboardService
 */
export class LeaderboardService {
  /**
   * @param {import('../core/EventBus.js').EventBus} bus
   * @param {import('../core/StorageService.js').StorageService} storage
   */
  constructor(bus, storage) {
    this.bus = bus;
    this.storage = storage;
    this.entries = this.#load();
  }

  #load() {
    try {
      const raw = this.storage.get(CONFIG.STORAGE_KEYS.LEADERBOARD, '[]');
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((e) => this.#isValidEntry(e))
        .sort(this.#compare)
        .slice(0, MAX_ENTRIES);
    } catch {
      return [];
    }
  }

  #isValidEntry(e) {
    return (
      e &&
      typeof e.peakRate === 'number' &&
      e.peakRate >= CONFIG.CURRENCY.MIN_RATE &&
      e.peakRate <= CONFIG.CURRENCY.MAX_RATE &&
      typeof e.score === 'number' &&
      e.score >= 0 &&
      typeof e.timestamp === 'number'
    );
  }

  #compare(a, b) {
    if (a.peakRate !== b.peakRate) return a.peakRate - b.peakRate; // lower rate = better
    if (a.score !== b.score) return b.score - a.score;             // more candles = better
    return b.timestamp - a.timestamp;                              // newer first
  }

  #persist() {
    this.storage.set(CONFIG.STORAGE_KEYS.LEADERBOARD, JSON.stringify(this.entries));
    this.bus.emit('leaderboard:changed', this.entries);
  }

  /**
   * Try to add a record. Returns { added, rank }.
   * @param {{ peakRate: number, score: number }} rec
   * @returns {{ added: boolean, rank: number }}
   */
  submit(rec) {
    if (!rec || typeof rec.peakRate !== 'number' || typeof rec.score !== 'number') {
      return { added: false, rank: -1 };
    }
    const entry = {
      peakRate: Math.round(rec.peakRate),
      score: Math.round(rec.score),
      timestamp: Date.now()
    };
    this.entries.push(entry);
    this.entries.sort(this.#compare);

    const idx = this.entries.findIndex((e) => e === entry);
    if (idx === -1 || idx >= MAX_ENTRIES) {
      // Entry didn't make the cut — drop it
      this.entries = this.entries.filter((e) => e !== entry).slice(0, MAX_ENTRIES);
      this.#persist();
      return { added: false, rank: -1 };
    }

    this.entries = this.entries.slice(0, MAX_ENTRIES);
    this.#persist();
    return { added: true, rank: idx + 1 };
  }

  /** @returns {Array<{ peakRate: number, score: number, timestamp: number }>} */
  getAll() {
    return this.entries.slice();
  }

  /** @returns {number} */
  getBestRank() {
    return this.entries.length > 0 ? 1 : -1;
  }

  clear() {
    this.entries = [];
    this.#persist();
  }
}
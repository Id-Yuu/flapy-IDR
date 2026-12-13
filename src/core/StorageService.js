/**
 * Safe localStorage wrapper with in-memory fallback.
 * @module core/StorageService
 */
export class StorageService {
  constructor() {
    /** @type {Map<string, string>} */
    this.memoryFallback = new Map();
  }

  /**
   * @param {string} key
   * @param {string|null} [defaultValue=null]
   * @returns {string|null}
   */
  get(key, defaultValue = null) {
    try {
      const val = window.localStorage.getItem(key);
      return val !== null ? val : defaultValue;
    } catch (_) {
      return this.memoryFallback.has(key) ? this.memoryFallback.get(key) : defaultValue;
    }
  }

  /**
   * @param {string} key
   * @param {string} value
   */
  set(key, value) {
    const strVal = String(value);
    try {
      window.localStorage.setItem(key, strVal);
    } catch (_) {
      this.memoryFallback.set(key, strVal);
    }
  }
}
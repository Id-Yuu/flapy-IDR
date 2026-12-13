import { CONFIG } from '../config/index.js';
import { DICTIONARY } from '../i18n/dictionary.js';

/**
 * Bilingual localization + currency formatting.
 * @module services/I18nService
 */
export class I18nService {
  /**
   * @param {import('../core/EventBus.js').EventBus} bus
   * @param {import('../core/StorageService.js').StorageService} storage
   */
  constructor(bus, storage) {
    this.bus = bus;
    this.storage = storage;
    this.lang = this.#loadLang();
  }

  #loadLang() {
    const saved = this.storage.get(CONFIG.STORAGE_KEYS.LANG, 'id');
    return saved === 'en' ? 'en' : 'id';
  }

  /**
   * @param {'id'|'en'} lang
   */
  setLanguage(lang) {
    const normalized = String(lang).toLowerCase();
    if ((normalized !== 'id' && normalized !== 'en') || normalized === this.lang) return;
    this.lang = normalized;
    this.storage.set(CONFIG.STORAGE_KEYS.LANG, normalized);
    document.documentElement.lang = normalized;
    this.bus.emit('lang:changed', normalized);
  }

  /**
   * @param {string} key
   * @param {Record<string, string|number>} [params={}]
   * @returns {string}
   */
  t(key, params = {}) {
    const dict = DICTIONARY[this.lang] || DICTIONARY.id;
    let str = dict[key] ?? key;
    for (const [k, v] of Object.entries(params)) {
      str = str.replace(`{${k}}`, String(v));
    }
    return str;
  }

  /** @param {number} val */
  formatNumber(val) {
    const locale = this.lang === 'id' ? 'id-ID' : 'en-US';
    return Math.round(val).toLocaleString(locale);
  }

  /** @param {number} val */
  formatCurrency(val) {
    return `Rp ${this.formatNumber(val)}`;
  }
}
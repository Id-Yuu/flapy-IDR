import { CONFIG } from '../config/index.js';

/**
 * Auto dark-theme controller driven by in-game score.
 * Dark mode ON  when score > DARK_ENTER_SCORE (default 20).
 * Dark mode OFF when score <= LIGHT_RETURN_SCORE (default 10).
 * Hysteresis prevents flicker near threshold.
 * @module services/ThemeController
 */
export class ThemeController {
  /**
   * @param {import('../core/EventBus.js').EventBus} bus
   */
  constructor(bus) {
    this.bus = bus;
    this.isDark = false;
    document.documentElement.setAttribute('data-theme', 'light');
  }

  /**
   * Evaluate score against thresholds and toggle theme when crossing.
   * @param {number} score
   */
  evaluate(score) {
    const { DARK_ENTER_SCORE, LIGHT_RETURN_SCORE } = CONFIG.THEME_MODE;

    if (!this.isDark && score > DARK_ENTER_SCORE) {
      this.#applyTheme(true);
    } else if (this.isDark && score <= LIGHT_RETURN_SCORE) {
      this.#applyTheme(false);
    }
  }

  /** Force reset to light (e.g. on new game). */
  reset() {
    this.#applyTheme(false);
  }

  /**
   * @param {boolean} dark
   */
  #applyTheme(dark) {
    if (this.isDark === dark) {
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      return;
    }
    this.isDark = dark;
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    this.#flashRipple();
    this.bus.emit('theme:changed', { dark });
  }

  #flashRipple() {
    const el = document.createElement('div');
    el.className = 'theme-flash-overlay';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 560);
  }
}
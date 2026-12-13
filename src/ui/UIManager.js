import { CONFIG } from '../config/index.js';
import { Header } from './components/Header.js';
import { Footer } from './components/Footer.js';
import { StartModal } from './components/StartModal.js';
import { GameOverModal } from './components/GameOverModal.js';
import { SirenOverlay } from './components/SirenOverlay.js';
import { LeaderboardPage } from './components/LeaderboardPage.js';

/**
 * Declarative DOM controller subscribing to EventBus.
 * Lifecycle:
 *   1. new UIManager({ bus, i18n, audio, mountEl })   — renders templates
 *   2. ui.attach({ engine, renderer, router, leaderboard }) — binds DOM & bus
 * @module ui/UIManager
 */
export class UIManager {
  constructor({ bus, i18n, audio, mountEl }) {
    this.bus = bus;
    this.i18n = i18n;
    this.audio = audio;
    this.mountEl = mountEl;

    this.engine = null;
    this.renderer = null;
    this.router = null;
    this.leaderboard = null;
    this.lastGameOverData = null;
    this._attached = false;

    this.#renderTemplates();
    this.#cacheElements();
  }

  attach({ engine, renderer, router, leaderboard }) {
    if (this._attached) return;
    if (!engine) throw new Error('[UIManager.attach] engine required');
    if (!renderer) throw new Error('[UIManager.attach] renderer required');
    if (!router) throw new Error('[UIManager.attach] router required');
    if (!leaderboard) throw new Error('[UIManager.attach] leaderboard required');

    this.engine = engine;
    this.renderer = renderer;
    this.router = router;
    this.leaderboard = leaderboard;
    this._attached = true;

    this.#bindDOM();
    this.#bindBus();
    this.syncTranslations();
    this.syncMuteState(this.audio.muted);
    this.#renderLeaderboard();
    this.#applyRoute(this.router.getCurrent());
  }

  #renderTemplates() {
    this.mountEl.innerHTML = `
      ${Header.template}
      <main id="viewport-container" class="relative flex-1 w-full h-full bg-white dark:bg-[#0f0a0a] overflow-hidden cursor-pointer theme-surface">
        <canvas id="chart-canvas"></canvas>
        ${SirenOverlay.template}
        ${StartModal.template}
        ${GameOverModal.template}
        ${LeaderboardPage.template}
      </main>
      ${Footer.template}
    `;
  }

  /** @param {string} id */
  #$id(id) {
    const el = document.getElementById(id);
    if (!el) console.warn(`[UIManager] missing element #${id}`);
    return el;
  }

  /** @param {string} id */
  #$btn(id) {
    return document.getElementById(id);
  }

  #cacheElements() {
    this.el = {
      header: this.#$id('app-header'),
      hudRate: this.#$id('hud-rate'),
      hudBest: this.#$id('hud-best'),
      hudScore: this.#$id('hud-score'),
      sirenVignette: this.#$id('siren-vignette'),
      sirenBadge: this.#$id('siren-badge'),
      slowMoBadgeText: this.#$id('slowmo-badge-text'),
      footerDot: this.#$id('footer-status-dot'),
      footerStatus: this.#$id('footer-status-text'),
      footerRange: this.#$id('footer-range'),
      overlayStart: this.#$id('overlay-start'),
      overlayGameOver: this.#$id('overlay-gameover'),
      goTitle: this.#$id('go-title'),
      goReason: this.#$id('go-reason'),
      goFinalVal: this.#$id('go-final-val'),
      goSessionVal: this.#$id('go-session-val'),
      goBestVal: this.#$id('go-best-val'),
      goScoreVal: this.#$id('go-score-val'),
      iconAudioOn: this.#$id('icon-audio-on'),
      iconAudioOff: this.#$id('icon-audio-off'),
      // Leaderboard
      leaderboardPage: this.#$id('leaderboard-page'),
      lbRows: this.#$id('lb-rows'),
      lbEmpty: this.#$id('lb-empty'),
      lbTableWrap: this.#$id('lb-table-wrap'),
      lbCount: this.#$id('lb-count'),
      btnLeaderboard: this.#$id('btn-leaderboard'),
      btnBackToGame: this.#$id('btn-back-to-game'),
      btnClearBoard: this.#$id('btn-clear-board')
    };
  }

  #safeAddClass(el, cls) { if (el && el.classList) el.classList.add(cls); }
  #safeRemoveClass(el, cls) { if (el && el.classList) el.classList.remove(cls); }
  #safeToggleClass(el, cls, force) { if (el && el.classList) el.classList.toggle(cls, force); }
  #safeSetText(el, text) { if (el) el.textContent = text; }
  #safeSetStyle(el, prop, val) { if (el && el.style) el.style.setProperty(prop, val); }

  #bindDOM() {
    document.querySelectorAll('#lang-switcher button[data-lang]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.i18n.setLanguage(btn.dataset.lang);
      });
    });

    const btnMute = this.#$btn('btn-mute');
    if (btnMute) btnMute.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio.toggleMute();
    });

    const btnStart = this.#$btn('btn-start');
    if (btnStart) btnStart.addEventListener('click', (e) => {
      e.stopPropagation();
      this.engine.start();
    });

    const btnRestart = this.#$btn('btn-restart');
    if (btnRestart) btnRestart.addEventListener('click', (e) => {
      e.stopPropagation();
      this.engine.start();
    });

    if (this.el.btnLeaderboard) {
      this.el.btnLeaderboard.addEventListener('click', (e) => {
        e.stopPropagation();
        this.router.navigate('leaderboard');
      });
    }
    if (this.el.btnBackToGame) {
      this.el.btnBackToGame.addEventListener('click', (e) => {
        e.stopPropagation();
        this.router.navigate('game');
      });
    }
    if (this.el.btnClearBoard) {
      this.el.btnClearBoard.addEventListener('click', (e) => {
        e.stopPropagation();
        const ok = window.confirm(this.i18n.t('btnClearConfirm'));
        if (ok) this.leaderboard.clear();
      });
    }

    const viewport = document.getElementById('viewport-container');
    if (viewport) {
      viewport.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button')) return;
        if (this.engine.state === 'PLAYING') {
          e.preventDefault();
          this.engine.flap();
        }
      });
    }

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === ' ') {
        if (this.router && this.router.getCurrent() === 'leaderboard') return;
        e.preventDefault();
        if (this.engine.state === 'PLAYING') this.engine.flap();
        else this.engine.start();
      }
    });
  }

  #bindBus() {
    this.bus.on('lang:changed', () => {
      this.syncTranslations();
      if (this.lastGameOverData && this.el.overlayGameOver && !this.el.overlayGameOver.classList.contains('hidden')) {
        this.#renderGameOver(this.lastGameOverData);
      }
      this.#renderLeaderboard();
    });

    this.bus.on('audio:muteChanged', (muted) => this.syncMuteState(muted));

    this.bus.on('theme:changed', ({ dark }) => this.#syncThemeToDOM(dark));

    this.bus.on('game:started', () => {
      this.lastGameOverData = null;
      this.#safeAddClass(this.el.overlayStart, 'hidden');
      this.#safeAddClass(this.el.overlayGameOver, 'hidden');
      this.#setSirenActive(false, 1.0);
      this.#syncThemeToDOM(false);
    });

    this.bus.on('game:tick', (data) => this.#syncLiveHUD(data));

    this.bus.on('game:over', (data) => {
      this.lastGameOverData = data;
      this.#setSirenActive(false, 1.0);
      this.#renderGameOver(data);
      this.#safeRemoveClass(this.el.overlayGameOver, 'hidden');
      // Auto-save to leaderboard
      if (this.leaderboard) {
        this.leaderboard.submit({
          peakRate: data.sessionBest,
          score: data.score
        });
      }
    });

    this.bus.on('leaderboard:changed', () => this.#renderLeaderboard());

    this.bus.on('route:changed', (route) => this.#applyRoute(route));
  }

  #applyRoute(route) {
    const onBoard = route === 'leaderboard';
    this.#safeToggleClass(this.el.leaderboardPage, 'hidden', !onBoard);
    if (onBoard) {
      this.#renderLeaderboard();
    }
  }

  #renderLeaderboard() {
    if (!this.leaderboard) return;
    if (!this.el.lbRows || !this.el.lbEmpty || !this.el.lbTableWrap) return;

    const entries = this.leaderboard.getAll();
    this.#safeSetText(this.el.lbCount, `${entries.length} / 50`);

    if (entries.length === 0) {
      this.#safeRemoveClass(this.el.lbEmpty, 'hidden');
      this.#safeAddClass(this.el.lbTableWrap, 'hidden');
      this.el.lbRows.innerHTML = '';
      return;
    }

    this.#safeAddClass(this.el.lbEmpty, 'hidden');
    this.#safeRemoveClass(this.el.lbTableWrap, 'hidden');

    const medals = ['🥇', '🥈', '🥉'];
    const locale = this.i18n.lang === 'id' ? 'id-ID' : 'en-US';

    this.el.lbRows.innerHTML = entries
      .map((entry, idx) => {
        const rank = idx + 1;
        const rankLabel = rank <= 3 ? medals[rank - 1] : String(rank);
        const dateStr = new Date(entry.timestamp).toLocaleDateString(locale, {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        });
        const isTop = rank === 1;
        const rowBg = isTop ? 'bg-amber-50/60 dark:bg-amber-950/20' : '';
        const rateClass = isTop
          ? 'text-amber-700 dark:text-amber-300'
          : 'text-red-600 dark:text-red-400';

        return `
          <div class="grid grid-cols-[40px_1fr_70px_120px] sm:grid-cols-[56px_1fr_90px_140px] items-center px-3 sm:px-4 py-2.5 ${rowBg}">
            <div class="font-extrabold text-sm text-slate-700 dark:text-slate-200">${rankLabel}</div>
            <div class="font-mono-num font-extrabold text-sm ${rateClass}">
              ${this.i18n.formatCurrency(entry.peakRate)}
            </div>
            <div class="text-center font-mono-num font-bold text-sm text-slate-700 dark:text-slate-300">
              ${entry.score}
            </div>
            <div class="text-right font-mono-num text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              ${dateStr}
            </div>
          </div>
        `;
      })
      .join('');
  }

  #syncThemeToDOM(dark) {
    if (this.renderer && typeof this.renderer.setTheme === 'function') {
      this.renderer.setTheme(dark);
    }
    document.body.style.backgroundColor = dark ? '#0f0a0a' : '#ffffff';
  }

  syncTranslations() {
    const activeLang = this.i18n.lang;
    document.querySelectorAll('#lang-switcher button[data-lang]').forEach((btn) => {
      const isSelected = btn.dataset.lang === activeLang;
      btn.className = isSelected
        ? 'px-1.5 py-0.5 text-[11px] font-extrabold rounded-xs transition cursor-pointer bg-red-600 text-white'
        : 'px-1.5 py-0.5 text-[11px] font-extrabold rounded-xs transition cursor-pointer text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40';
    });

    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const key = node.getAttribute('data-i18n');
      node.textContent = this.i18n.t(key);
    });

    const minStr = this.i18n.formatNumber(CONFIG.CURRENCY.MIN_RATE);
    const maxStr = this.i18n.formatNumber(CONFIG.CURRENCY.MAX_RATE);
    this.#safeSetText(this.el.footerRange, `${minStr} — ${maxStr}`);
  }

  syncMuteState(muted) {
    this.#safeToggleClass(this.el.iconAudioOn, 'hidden', muted);
    this.#safeToggleClass(this.el.iconAudioOff, 'hidden', !muted);
  }

  #syncLiveHUD({ currentRate, allTimeBest, score, isDanger, sirenSpeedSec, timeScale = 1.0 }) {
    this.#safeSetText(this.el.hudRate, this.i18n.formatCurrency(currentRate));
    this.#safeSetText(this.el.hudBest, this.i18n.formatCurrency(allTimeBest));
    this.#safeSetText(this.el.hudScore, String(score));

    const { RALLY_THRESHOLD, START_RATE, DANGER_THRESHOLD } = CONFIG.CURRENCY;
    let statusKey = 'statusStable';
    let dotClass = 'bg-slate-400';
    let textClass = 'text-slate-700 dark:text-slate-300';

    if (currentRate > DANGER_THRESHOLD) {
      statusKey = 'statusCritical';
      dotClass = 'bg-red-950 animate-ping';
      textClass = 'text-red-950 dark:text-red-300';
    } else if (currentRate > START_RATE + 1500) {
      statusKey = 'statusWarning';
      dotClass = 'bg-red-600';
      textClass = 'text-red-600 dark:text-red-400';
    } else if (currentRate <= RALLY_THRESHOLD) {
      statusKey = 'statusStrong';
      dotClass = 'bg-emerald-500';
      textClass = 'text-emerald-700 dark:text-emerald-400';
    }

    if (this.el.footerDot) this.el.footerDot.className = `w-2 h-2 rounded-full ${dotClass}`;
    if (this.el.footerStatus) {
      this.el.footerStatus.className = `font-extrabold tracking-wider uppercase ${textClass}`;
      this.el.footerStatus.textContent = this.i18n.t(statusKey);
    }

    if (sirenSpeedSec) {
      document.documentElement.style.setProperty('--siren-speed', `${sirenSpeedSec.toFixed(2)}s`);
    }
    this.#setSirenActive(isDanger, timeScale);
  }

  #setSirenActive(active, timeScale = 1.0) {
    this.#safeToggleClass(this.el.sirenVignette, 'hidden', !active);
    this.#safeToggleClass(this.el.sirenBadge, 'hidden', !active);
    this.#safeToggleClass(this.el.hudRate, 'rate-danger-active', active);

    if (active && this.el.slowMoBadgeText) {
      this.el.slowMoBadgeText.textContent = `${this.i18n.t('slowMoTag')} ${timeScale.toFixed(2)}x`;
    }
  }

  #renderGameOver({ reason, finalRate, sessionBest, allTimeBest, score }) {
    const formattedFinal = this.i18n.formatCurrency(finalRate);

    if (reason === 'CRASH') {
      this.#safeSetText(this.el.goTitle, this.i18n.t('goTitleCrash'));
      this.#safeSetText(this.el.goReason, this.i18n.t('goReasonCrash'));
    } else if (reason === 'CEILING') {
      this.#safeSetText(this.el.goTitle, this.i18n.t('goTitleHalted'));
      this.#safeSetText(this.el.goReason, this.i18n.t('goReasonCeiling'));
    } else {
      this.#safeSetText(this.el.goTitle, this.i18n.t('goTitleHalted'));
      this.#safeSetText(this.el.goReason, this.i18n.t('goReasonCandle', { rate: formattedFinal }));
    }

    this.#safeSetText(this.el.goFinalVal, formattedFinal);
    this.#safeSetText(this.el.goSessionVal, this.i18n.formatCurrency(sessionBest));
    this.#safeSetText(this.el.goBestVal, this.i18n.formatCurrency(allTimeBest));
    this.#safeSetText(this.el.goScoreVal, String(score));
  }
}
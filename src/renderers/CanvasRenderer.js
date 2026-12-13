import { CONFIG } from '../config/index.js';

/**
 * Canvas 2D renderer for chart, candlesticks & arrow.
 * @module renderers/CanvasRenderer
 */
export class CanvasRenderer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {import('../services/I18nService.js').I18nService} i18n
   */
  constructor(canvas, i18n) {
    if (!canvas) throw new Error('[CanvasRenderer] canvas element is required');
    if (!i18n) throw new Error('[CanvasRenderer] i18n service is required');

    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) throw new Error('[CanvasRenderer] 2D context unavailable');

    this.i18n = i18n;
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.isDark = false;

    // Defensive default size so render() is safe before first resize()
    this.width = Math.max(200, canvas.clientWidth || 320);
    this.height = Math.max(200, canvas.clientHeight || 480);
  }

  // ─── Theme ──────────────────────────────────────────────
  /** @param {boolean} dark */
  setTheme(dark) {
    this.isDark = !!dark;
  }

  /** @returns {typeof CONFIG.THEME | typeof CONFIG.THEME_DARK} */
  get palette() {
    return this.isDark ? CONFIG.THEME_DARK : CONFIG.THEME;
  }

  // ─── Geometry getters ───────────────────────────────────
  get isMobile() { return this.width < 640; }
  get axisWidth() { return this.isMobile ? CONFIG.THEME.AXIS_WIDTH_MOBILE : CONFIG.THEME.AXIS_WIDTH_DESKTOP; }
  get plotWidth() { return Math.max(120, this.width - this.axisWidth); }
  get plotTop() { return 16; }
  get plotBottom() { return Math.max(this.plotTop + 120, this.height - 16); }
  get plotHeight() { return this.plotBottom - this.plotTop; }
  get arrowX() {
    const ratio = this.isMobile ? CONFIG.THEME.ARROW_X_RATIO_MOBILE : CONFIG.THEME.ARROW_X_RATIO_DESKTOP;
    return Math.round(this.plotWidth * ratio);
  }

  getBounds() {
    return {
      isMobile: this.isMobile,
      plotWidth: this.plotWidth,
      plotTop: this.plotTop,
      plotBottom: this.plotBottom,
      plotHeight: this.plotHeight
    };
  }

  // ─── PUBLIC: resize (called by engine + bootstrap) ──────
  /**
   * Resize canvas backing store with HiDPI scaling.
   * @param {number} cssWidth
   * @param {number} cssHeight
   */
  resize(cssWidth, cssHeight) {
    const w = Math.max(200, Number(cssWidth) || 0);
    const h = Math.max(200, Number(cssHeight) || 0);
    this.width = w;
    this.height = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  // ─── Coordinate transforms ──────────────────────────────
  /** @param {number} rate */
  rateToY(rate) {
    const { MIN_RATE, MAX_RATE } = CONFIG.CURRENCY;
    const clamped = Math.max(MIN_RATE, Math.min(MAX_RATE, rate));
    const ratio = (clamped - MIN_RATE) / (MAX_RATE - MIN_RATE);
    return this.plotTop + ratio * this.plotHeight;
  }

  /** @param {number} y */
  yToRate(y) {
    const { MIN_RATE, MAX_RATE } = CONFIG.CURRENCY;
    const clampedY = Math.max(this.plotTop, Math.min(this.plotBottom, y));
    const ratio = (clampedY - this.plotTop) / this.plotHeight;
    return MIN_RATE + ratio * (MAX_RATE - MIN_RATE);
  }

  // ─── Render ─────────────────────────────────────────────
  /** @param {Object} snapshot */
  render(snapshot) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.fillStyle = this.palette.SURFACE;
    ctx.fillRect(0, 0, this.width, this.height);

    this.#drawGridAndThresholds(snapshot.gridOffset, snapshot.dangerPulse);
    this.#drawCandlesticks(snapshot.obstacles);
    this.#drawPriceLineAndArea(snapshot.trail, snapshot.arrowY, snapshot.isDanger);
    this.#drawDirectionalArrow(this.arrowX, snapshot.arrowY, snapshot.velocityY, snapshot.isDanger, snapshot.timeScale);
    this.#drawRightPriceAxis(snapshot.currentRate, snapshot.arrowY, snapshot.isDanger);
  }

  #drawGridAndThresholds(gridOffset, dangerPulse) {
    const ctx = this.ctx;
    const p = this.palette;
    const { MIN_RATE, MAX_RATE, DANGER_THRESHOLD, GRID_STEP } = CONFIG.CURRENCY;
    const plotW = this.plotWidth;

    const colSpacing = 68;
    const offsetX = -(gridOffset % colSpacing);
    ctx.strokeStyle = p.GRID_LINE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = offsetX; x <= plotW; x += colSpacing) {
      if (x < 0) continue;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    ctx.stroke();

    for (let rate = MIN_RATE; rate <= MAX_RATE; rate += GRID_STEP) {
      const y = this.rateToY(rate);
      const isLimit = rate === MIN_RATE || rate === MAX_RATE;
      ctx.strokeStyle = isLimit ? p.GRID_MAJOR : p.GRID_LINE;
      ctx.lineWidth = isLimit ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(plotW, y);
      ctx.stroke();
    }

    const dangerY = this.rateToY(DANGER_THRESHOLD);
    const bottomY = this.rateToY(MAX_RATE);
    const zoneAlpha = 0.04 + dangerPulse * 0.14;
    ctx.fillStyle = this.isDark
      ? `rgba(248, 113, 113, ${zoneAlpha.toFixed(3)})`
      : `rgba(127, 29, 29, ${zoneAlpha.toFixed(3)})`;
    ctx.fillRect(0, dangerY, plotW, bottomY - dangerY);

    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = dangerPulse > 0 ? p.RED_DARK_WARM : (this.isDark ? '#7f1d1d' : '#fca5a5');
    ctx.lineWidth = dangerPulse > 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(0, dangerY);
    ctx.lineTo(plotW, dangerY);
    ctx.stroke();
    ctx.restore();
  }

  #drawCandlesticks(obstacles) {
    const ctx = this.ctx;
    const p = this.palette;
    const candleW = CONFIG.OBSTACLES.CANDLE_WIDTH;
    const wickW = CONFIG.OBSTACLES.WICK_WIDTH;

    for (const obs of obstacles) {
      const centerX = obs.x + candleW / 2;

      if (obs.gapTop > 0) {
        ctx.fillStyle = p.RED_PRIMARY;
        ctx.fillRect(centerX - wickW / 2, 0, wickW, obs.gapTop + 10);
        const bodyHeight = Math.max(6, obs.gapTop - 10);
        this.#roundRect(ctx, obs.x, 0, candleW, bodyHeight, 4);
        ctx.fill();
      }

      if (obs.gapBottom < this.height) {
        ctx.fillStyle = p.RED_PRIMARY;
        ctx.fillRect(centerX - wickW / 2, obs.gapBottom - 10, wickW, this.height - obs.gapBottom + 10);
        const bodyTop = obs.gapBottom + 10;
        const bodyHeight = Math.max(6, this.height - bodyTop);
        ctx.fillStyle = p.SURFACE;
        ctx.strokeStyle = p.RED_PRIMARY;
        ctx.lineWidth = 2.2;
        this.#roundRect(ctx, obs.x, bodyTop, candleW, bodyHeight, 4);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  #drawPriceLineAndArea(trail, arrowY, isDanger) {
    if (!trail || trail.length < 2) return;
    const ctx = this.ctx;
    const p = this.palette;
    const lineColor = isDanger ? p.RED_DARK_WARM : p.RED_PRIMARY;

    const grad = ctx.createLinearGradient(0, this.plotTop, 0, this.plotBottom);
    if (this.isDark) {
      grad.addColorStop(0, isDanger ? 'rgba(252, 165, 165, 0.22)' : 'rgba(248, 113, 113, 0.18)');
    } else {
      grad.addColorStop(0, isDanger ? 'rgba(127, 29, 29, 0.16)' : 'rgba(220, 38, 38, 0.12)');
    }
    grad.addColorStop(1, 'rgba(220, 38, 38, 0.00)');

    ctx.beginPath();
    ctx.moveTo(trail[0].x, this.height);
    for (const pt of trail) ctx.lineTo(pt.x, pt.y);
    ctx.lineTo(this.arrowX, arrowY);
    ctx.lineTo(this.arrowX, this.height);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (let i = 1; i < trail.length; i++) ctx.lineTo(trail[i].x, trail[i].y);
    ctx.lineTo(this.arrowX, arrowY);
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  #drawDirectionalArrow(x, y, velocityY, isDanger, timeScale = 1.0) {
    const ctx = this.ctx;
    const p = this.palette;
    const angle = Math.max(-0.55, Math.min(0.65, velocityY / 820));
    const color = isDanger ? p.RED_DARK_WARM : p.RED_PRIMARY;
    const slowFactor = Math.max(0, 1 - timeScale);

    ctx.save();
    ctx.translate(x, y);

    if (slowFactor > 0.05) {
      ctx.beginPath();
      ctx.arc(0, 0, 18 + slowFactor * 10, 0, Math.PI * 2);
      ctx.strokeStyle = this.isDark
        ? `rgba(252, 165, 165, ${(slowFactor * 0.65).toFixed(3)})`
        : `rgba(127, 29, 29, ${(slowFactor * 0.55).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.rotate(angle);
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fillStyle = this.isDark
      ? (isDanger ? 'rgba(252, 165, 165, 0.28)' : 'rgba(248, 113, 113, 0.22)')
      : (isDanger ? 'rgba(127, 29, 29, 0.22)' : 'rgba(220, 38, 38, 0.14)');
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-9, -8.5);
    ctx.lineTo(-4.5, 0);
    ctx.lineTo(-9, 8.5);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = this.isDark ? '#0f0a0a' : '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  #drawRightPriceAxis(currentRate, arrowY, isDanger) {
    const ctx = this.ctx;
    const p = this.palette;
    const plotW = this.plotWidth;
    const axisW = this.axisWidth;
    const { MIN_RATE, MAX_RATE, GRID_STEP } = CONFIG.CURRENCY;

    ctx.fillStyle = p.AXIS_BG;
    ctx.fillRect(plotW, 0, axisW, this.height);

    ctx.strokeStyle = p.AXIS_BORDER;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotW, 0);
    ctx.lineTo(plotW, this.height);
    ctx.stroke();

    ctx.fillStyle = p.AXIS_TEXT;
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let rate = MIN_RATE; rate <= MAX_RATE; rate += GRID_STEP) {
      ctx.fillText(this.i18n.formatNumber(rate), plotW + 8, this.rateToY(rate));
    }

    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = isDanger ? p.RED_DARK_WARM : p.RED_PRIMARY;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.arrowX + 14, arrowY);
    ctx.lineTo(plotW, arrowY);
    ctx.stroke();
    ctx.restore();

    const tagH = 20;
    const clampedTagY = Math.max(tagH / 2 + 2, Math.min(this.height - tagH / 2 - 2, arrowY));
    ctx.fillStyle = isDanger ? p.RED_DARK_WARM : p.RED_PRIMARY;
    this.#roundRect(ctx, plotW + 3, clampedTagY - tagH / 2, axisW - 6, tagH, 4);
    ctx.fill();

    ctx.fillStyle = this.isDark ? '#0f0a0a' : '#ffffff';
    ctx.font = '800 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.i18n.formatNumber(currentRate), plotW + axisW / 2, clampedTagY + 0.5);
  }

  #roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}
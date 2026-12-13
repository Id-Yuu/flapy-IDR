import { CONFIG } from '../config/index.js';

/**
 * Core state machine orchestrator.
 * @module core/GameEngine
 */
export class GameEngine {
  /**
   * @param {Object} deps
   * @param {import('./EventBus.js').EventBus} deps.bus
   * @param {import('./StorageService.js').StorageService} deps.storage
   * @param {import('./TimeController.js').TimeController} deps.time
   * @param {import('../services/PhysicsSystem.js').PhysicsSystem} deps.physics
   * @param {import('../renderers/CanvasRenderer.js').CanvasRenderer} deps.renderer
   * @param {import('../services/AudioController.js').AudioController} deps.audio
   * @param {import('../services/ThemeController.js').ThemeController} deps.themeController
   * @param {HTMLElement} deps.viewportEl
   */
  constructor({ bus, storage, time, physics, renderer, audio, viewportEl, themeController }) {
    if (!renderer) throw new Error('[GameEngine] renderer dependency is required');
    this.bus = bus;
    this.storage = storage;
    this.time = time;
    this.physics = physics;
    this.renderer = renderer;
    this.audio = audio;
    this.themeController = themeController;
    this.viewportEl = viewportEl;

    this.state = 'IDLE';
    this.currentRate = CONFIG.CURRENCY.START_RATE;
    this.sessionBest = CONFIG.CURRENCY.START_RATE;
    this.allTimeBest = this.#loadBestRate();
    this.score = 0;

    this.arrow = { y: 0, vy: 0 };
    this.gridOffset = 0;
    this.trail = [];
    this.obstacles = [];
    this.spawnTimer = 0;
    this.idleClock = 0;
    this.lastFrameTime = 0;

    // NOTE: resize() not called here — bootstrap handles initial sizing.
    // This avoids constructor-side effects & keeps engine testable.
    window.addEventListener('resize', () => this.#handleResize());
    this.#resetIdle();
  }

  #loadBestRate() {
    const saved = Number(this.storage.get(CONFIG.STORAGE_KEYS.BEST_RATE, '0'));
    if (saved >= CONFIG.CURRENCY.MIN_RATE && saved <= CONFIG.CURRENCY.MAX_RATE) return saved;
    return CONFIG.CURRENCY.START_RATE;
  }

  #saveBestRate(rate) {
    this.storage.set(CONFIG.STORAGE_KEYS.BEST_RATE, String(Math.round(rate)));
  }

  #handleResize() {
    if (typeof this.renderer.resize !== 'function') return;
    const preservedRate = this.currentRate;
    this.renderer.resize(this.viewportEl.clientWidth, this.viewportEl.clientHeight);
    this.arrow.y = this.renderer.rateToY(preservedRate);
  }

  #resetIdle() {
    this.state = 'IDLE';
    this.time.reset();
    this.currentRate = CONFIG.CURRENCY.START_RATE;
    this.arrow.y = this.renderer.rateToY(this.currentRate);
    this.arrow.vy = 0;
    this.#initTrail();
    this.bus.emit('game:tick', {
      currentRate: this.currentRate,
      allTimeBest: this.allTimeBest,
      score: 0,
      isDanger: false,
      timeScale: CONFIG.TIME.NORMAL_SCALE
    });
  }

  #initTrail() {
    this.trail = [];
    const targetX = this.renderer.arrowX;
    const step = CONFIG.THEME.TRAIL_SPACING_PX;
    for (let x = 0; x <= targetX; x += step) {
      this.trail.push({ x, y: this.arrow.y });
    }
  }

  start() {
    this.state = 'PLAYING';
    this.time.reset();
    this.currentRate = CONFIG.CURRENCY.START_RATE;
    this.sessionBest = CONFIG.CURRENCY.START_RATE;
    this.score = 0;
    this.obstacles = [];
    this.spawnTimer = 0.25;
    this.arrow.y = this.renderer.rateToY(this.currentRate);
    this.arrow.vy = 0;
    this.#initTrail();

    if (this.themeController) this.themeController.reset();
    this.bus.emit('game:started');
    this.flap();
  }

  flap() {
    if (this.state !== 'PLAYING') return;
    this.arrow.vy = CONFIG.PHYSICS.FLAP_VELOCITY;
    this.audio.playFlap(this.time.currentScale);
  }

  #advanceTrail(dx) {
    const arrowX = this.renderer.arrowX;
    for (const pt of this.trail) pt.x -= dx;
    while (this.trail.length > 0 && this.trail[0].x < -16) this.trail.shift();
    const last = this.trail[this.trail.length - 1];
    if (!last || arrowX - last.x >= CONFIG.THEME.TRAIL_SPACING_PX) {
      this.trail.push({ x: arrowX, y: this.arrow.y });
    } else {
      last.y = this.arrow.y;
    }
  }

  #triggerGameOver(reason) {
    this.state = 'GAME_OVER';
    this.time.reset();
    this.audio.playCrash();
    this.bus.emit('game:over', {
      reason,
      finalRate: this.currentRate,
      sessionBest: this.sessionBest,
      allTimeBest: this.allTimeBest,
      score: this.score
    });
  }

  update(rawDt) {
    const baseSpeed = this.physics.getScrollSpeed(this.score);

    if (this.state === 'IDLE') {
      this.idleClock += rawDt;
      const dx = baseSpeed * 0.45 * rawDt;
      this.gridOffset += dx;
      this.currentRate = CONFIG.CURRENCY.START_RATE + Math.sin(this.idleClock * 2.3) * 750;
      this.arrow.y = this.renderer.rateToY(this.currentRate);
      this.#advanceTrail(dx);
      return { isDanger: false, dangerPulse: 0, timeScale: CONFIG.TIME.NORMAL_SCALE };
    }

    if (this.state !== 'PLAYING') {
      return { isDanger: false, dangerPulse: 0, timeScale: CONFIG.TIME.NORMAL_SCALE };
    }

    const { DANGER_THRESHOLD, MAX_RATE } = CONFIG.CURRENCY;
    const isDangerBefore = this.currentRate > DANGER_THRESHOLD;
    const preSeverity = isDangerBefore
      ? Math.min(1, (this.currentRate - DANGER_THRESHOLD) / (MAX_RATE - DANGER_THRESHOLD))
      : 0;
    const { scaledDt, timeScale } = this.time.step(rawDt, isDangerBefore, preSeverity);

    this.physics.integrateArrow(this.arrow, scaledDt);
    this.currentRate = this.renderer.yToRate(this.arrow.y);

    if (this.currentRate < this.sessionBest) this.sessionBest = this.currentRate;
    if (this.currentRate < this.allTimeBest) {
      this.allTimeBest = this.currentRate;
      this.#saveBestRate(this.allTimeBest);
    }

    const dx = baseSpeed * scaledDt;
    this.gridOffset += dx;
    this.#advanceTrail(dx);

    this.spawnTimer -= scaledDt;
    if (this.spawnTimer <= 0) {
      this.obstacles.push(this.physics.createObstacle(this.renderer.getBounds()));
      this.spawnTimer = Math.max(
        CONFIG.OBSTACLES.MIN_SPAWN_INTERVAL_SEC,
        CONFIG.OBSTACLES.SPAWN_INTERVAL_SEC - this.score * 0.012
      );
    }

    const arrowX = this.renderer.arrowX;
    const candleW = CONFIG.OBSTACLES.CANDLE_WIDTH;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.x -= dx;

      if (!obs.passed && obs.x + candleW / 2 < arrowX) {
        obs.passed = true;
        this.score += 1;
        this.audio.playScore();
        if (this.themeController) this.themeController.evaluate(this.score);
      }

      if (this.physics.intersectsObstacle(arrowX, this.arrow.y, obs)) {
        this.#triggerGameOver('CANDLE');
        return { isDanger: false, dangerPulse: 0, timeScale: CONFIG.TIME.NORMAL_SCALE };
      }

      if (obs.x + candleW < -30) this.obstacles.splice(i, 1);
    }

    const topY = this.renderer.rateToY(CONFIG.CURRENCY.MIN_RATE);
    const bottomY = this.renderer.rateToY(CONFIG.CURRENCY.MAX_RATE);

    if (this.arrow.y <= topY + 2) {
      this.arrow.y = topY;
      this.currentRate = CONFIG.CURRENCY.MIN_RATE;
      this.#triggerGameOver('CEILING');
      return { isDanger: false, dangerPulse: 0, timeScale: CONFIG.TIME.NORMAL_SCALE };
    }

    if (this.arrow.y >= bottomY - 2) {
      this.arrow.y = bottomY;
      this.currentRate = CONFIG.CURRENCY.MAX_RATE;
      this.#triggerGameOver('CRASH');
      return { isDanger: false, dangerPulse: 0, timeScale: CONFIG.TIME.NORMAL_SCALE };
    }

    const isDanger = this.currentRate > DANGER_THRESHOLD;
    let dangerPulse = 0;
    let sirenSpeedSec = 0.42;

    if (isDanger) {
      const severity = Math.min(1, (this.currentRate - DANGER_THRESHOLD) / (MAX_RATE - DANGER_THRESHOLD));
      const hz = CONFIG.SIREN.MIN_HZ + severity * (CONFIG.SIREN.MAX_HZ - CONFIG.SIREN.MIN_HZ);
      sirenSpeedSec = Math.max(0.2, 1 / hz);
      dangerPulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.001 * hz * Math.PI * 2);
      this.audio.updateSiren(true, rawDt, severity);
    } else {
      this.audio.updateSiren(false, rawDt, 0);
    }

    this.bus.emit('game:tick', {
      currentRate: this.currentRate,
      allTimeBest: this.allTimeBest,
      score: this.score,
      isDanger,
      sirenSpeedSec,
      timeScale
    });

    return { isDanger, dangerPulse, timeScale };
  }

  run() {
    const loop = (timestamp) => {
      if (!this.lastFrameTime) this.lastFrameTime = timestamp;
      const rawDt = Math.min(CONFIG.TIME.MAX_RAW_DT, (timestamp - this.lastFrameTime) / 1000);
      this.lastFrameTime = timestamp;

      const { isDanger, dangerPulse, timeScale } = this.update(rawDt);
      this.renderer.render({
        currentRate: this.currentRate,
        arrowY: this.arrow.y,
        velocityY: this.arrow.vy,
        gridOffset: this.gridOffset,
        trail: this.trail,
        obstacles: this.obstacles,
        isDanger,
        dangerPulse,
        timeScale
      });

      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
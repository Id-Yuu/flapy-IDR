import './style.css';
import { EventBus } from './core/EventBus.js';
import { StorageService } from './core/StorageService.js';
import { TimeController } from './core/TimeController.js';
import { GameEngine } from './core/GameEngine.js';
import { Router } from './core/Router.js';
import { I18nService } from './services/I18nService.js';
import { PhysicsSystem } from './services/PhysicsSystem.js';
import { AudioController } from './services/AudioController.js';
import { ThemeController } from './services/ThemeController.js';
import { LeaderboardService } from './services/LeaderboardService.js';
import { CanvasRenderer } from './renderers/CanvasRenderer.js';
import { UIManager } from './ui/UIManager.js';

const bootstrap = () => {
  const mountEl = document.getElementById('app');
  if (!mountEl) throw new Error('[bootstrap] #app mount element not found');

  // 1) Core services
  const bus = new EventBus();
  const storage = new StorageService();
  const i18n = new I18nService(bus, storage);
  const time = new TimeController();
  const physics = new PhysicsSystem();
  const audio = new AudioController(bus, storage);
  const themeController = new ThemeController(bus);
  const leaderboard = new LeaderboardService(bus, storage);
  const router = new Router(bus);

  // 2) UI shell — renders DOM templates (canvas now exists)
  const ui = new UIManager({ bus, i18n, audio, mountEl });

  // 3) Renderer — must be constructed AFTER DOM templates exist
  const canvas = document.getElementById('chart-canvas');
  const viewportEl = document.getElementById('viewport-container');
  if (!canvas) throw new Error('[bootstrap] #chart-canvas missing after UI mount');
  if (!viewportEl) throw new Error('[bootstrap] #viewport-container missing after UI mount');

  const renderer = new CanvasRenderer(canvas, i18n);

  if (typeof renderer.resize !== 'function') {
    console.error('[bootstrap] renderer is:', renderer);
    console.error('[bootstrap] renderer constructor:', renderer?.constructor?.name);
    throw new Error(
      '[bootstrap] CanvasRenderer.resize is not a function. ' +
      'Likely cause: src/renderers/CanvasRenderer.js is stale or duplicated.'
    );
  }

  renderer.resize(viewportEl.clientWidth, viewportEl.clientHeight);

  // 4) Engine — inject fully-formed deps
  const engine = new GameEngine({
    bus,
    storage,
    time,
    physics,
    renderer,
    audio,
    viewportEl,
    themeController
  });

  // 5) Wire UI → engine/renderer/router/leaderboard, bind DOM & bus
  ui.attach({ engine, renderer, router, leaderboard });

  // 6) Boot game loop
  engine.run();
};

window.addEventListener('DOMContentLoaded', bootstrap);
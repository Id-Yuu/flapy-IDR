/**
 * Minimal hash-based SPA router.
 * Routes: '#/' (game), '#/leaderboard'.
 * @module core/Router
 */
export class Router {
  /** @param {import('./EventBus.js').EventBus} bus */
  constructor(bus) {
    this.bus = bus;
    this.current = this.#parse();
    window.addEventListener('hashchange', () => {
      const next = this.#parse();
      if (next !== this.current) {
        this.current = next;
        this.bus.emit('route:changed', next);
      }
    });
  }

  #parse() {
    const hash = window.location.hash.replace(/^#/, '') || '/';
    if (hash === '/leaderboard') return 'leaderboard';
    return 'game';
  }

  /** @param {'game'|'leaderboard'} route */
  navigate(route) {
    const target = route === 'leaderboard' ? '#/leaderboard' : '#/';
    if (window.location.hash === target) return;
    window.location.hash = target;
  }

  /** @returns {'game'|'leaderboard'} */
  getCurrent() {
    return this.current;
  }
}
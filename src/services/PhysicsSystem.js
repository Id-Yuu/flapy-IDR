import { CONFIG } from '../config/index.js';

/**
 * Kinematics, obstacle spawning, and collision detection.
 * @module services/PhysicsSystem
 */
export class PhysicsSystem {
  /** @param {number} score */
  getScrollSpeed(score) {
    const { BASE_SCROLL_SPEED, MAX_SCROLL_SPEED, SPEED_PER_POINT } = CONFIG.PHYSICS;
    return Math.min(MAX_SCROLL_SPEED, BASE_SCROLL_SPEED + score * SPEED_PER_POINT);
  }

  /**
   * @param {{ y: number, vy: number }} body
   * @param {number} dt
   */
  integrateArrow(body, dt) {
    body.vy = Math.min(CONFIG.PHYSICS.MAX_FALL_SPEED, body.vy + CONFIG.PHYSICS.GRAVITY * dt);
    body.y += body.vy * dt;
  }

  /**
   * @param {{ isMobile: boolean, plotWidth: number, plotTop: number, plotBottom: number, plotHeight: number }} bounds
   */
  createObstacle(bounds) {
    const { GAP_RATIO_DESKTOP, GAP_RATIO_MOBILE, MIN_GAP_PX, MAX_GAP_PX, SAFE_MARGIN_PX } = CONFIG.OBSTACLES;
    const ratio = bounds.isMobile ? GAP_RATIO_MOBILE : GAP_RATIO_DESKTOP;
    const gapSize = Math.max(MIN_GAP_PX, Math.min(MAX_GAP_PX, bounds.plotHeight * ratio));

    const minCenter = bounds.plotTop + SAFE_MARGIN_PX + gapSize / 2;
    const maxCenter = bounds.plotBottom - SAFE_MARGIN_PX - gapSize / 2;
    const center = minCenter + Math.random() * Math.max(20, maxCenter - minCenter);

    return {
      x: bounds.plotWidth + 20,
      gapTop: center - gapSize / 2,
      gapBottom: center + gapSize / 2,
      passed: false
    };
  }

  /**
   * @param {number} arrowX
   * @param {number} arrowY
   * @param {{ x: number, gapTop: number, gapBottom: number }} obs
   */
  intersectsObstacle(arrowX, arrowY, obs) {
    const hitR = CONFIG.PHYSICS.HIT_RADIUS;
    const candleW = CONFIG.OBSTACLES.CANDLE_WIDTH;
    const overlapsX = arrowX + hitR > obs.x + 2 && arrowX - hitR < obs.x + candleW - 2;
    if (!overlapsX) return false;
    return arrowY - hitR < obs.gapTop || arrowY + hitR > obs.gapBottom;
  }
}
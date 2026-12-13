import { CONFIG } from '../config/index.js';

/**
 * Smooth time-dilation / slow-motion interpolator.
 * @module core/TimeController
 */
export class TimeController {
  constructor() {
    this.currentScale = CONFIG.TIME.NORMAL_SCALE;
    this.targetScale = CONFIG.TIME.NORMAL_SCALE;
  }

  reset() {
    this.currentScale = CONFIG.TIME.NORMAL_SCALE;
    this.targetScale = CONFIG.TIME.NORMAL_SCALE;
  }

  /**
   * @param {number} rawDt
   * @param {boolean} isDanger
   * @param {number} [severity=0]
   * @returns {{ scaledDt: number, timeScale: number }}
   */
  step(rawDt, isDanger, severity = 0) {
    const { DANGER_ENTRY_SCALE, DANGER_MIN_SCALE, NORMAL_SCALE, INTERPOLATION_SPEED } = CONFIG.TIME;

    this.targetScale = isDanger
      ? DANGER_ENTRY_SCALE - severity * (DANGER_ENTRY_SCALE - DANGER_MIN_SCALE)
      : NORMAL_SCALE;

    const blend = 1 - Math.exp(-INTERPOLATION_SPEED * rawDt);
    this.currentScale += (this.targetScale - this.currentScale) * blend;

    if (Math.abs(this.targetScale - this.currentScale) < 0.002) {
      this.currentScale = this.targetScale;
    }

    return { scaledDt: rawDt * this.currentScale, timeScale: this.currentScale };
  }
}
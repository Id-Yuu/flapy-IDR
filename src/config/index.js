/**
 * Centralized, frozen application constants.
 * @module config
 */
export const CONFIG = Object.freeze({
  CURRENCY: Object.freeze({
    MIN_RATE: 6000,
    MAX_RATE: 20000,
    START_RATE: 14500,
    DANGER_THRESHOLD: 18500,
    RALLY_THRESHOLD: 11500,
    GRID_STEP: 2000
  }),
  PHYSICS: Object.freeze({
    GRAVITY: 1420,
    FLAP_VELOCITY: -455,
    MAX_FALL_SPEED: 740,
    BASE_SCROLL_SPEED: 195,
    MAX_SCROLL_SPEED: 345,
    SPEED_PER_POINT: 4.5,
    HIT_RADIUS: 10
  }),
  TIME: Object.freeze({
    NORMAL_SCALE: 1.0,
    DANGER_MIN_SCALE: 0.52,
    DANGER_ENTRY_SCALE: 0.68,
    INTERPOLATION_SPEED: 6.5,
    MAX_RAW_DT: 0.05
  }),
  OBSTACLES: Object.freeze({
    CANDLE_WIDTH: 36,
    WICK_WIDTH: 3,
    GAP_RATIO_DESKTOP: 0.27,
    GAP_RATIO_MOBILE: 0.31,
    MIN_GAP_PX: 132,
    MAX_GAP_PX: 215,
    SAFE_MARGIN_PX: 46,
    SPAWN_INTERVAL_SEC: 1.75,
    MIN_SPAWN_INTERVAL_SEC: 1.15
  }),
  THEME_MODE: Object.freeze({
    DARK_ENTER_SCORE: 20,
    LIGHT_RETURN_SCORE: 10
  }),
  THEME: Object.freeze({
    RED_PRIMARY: '#dc2626',
    RED_DARK_WARM: '#7f1d1d',
    RED_DEEP_WARM: '#450a0a',
    RED_SOFT_FILL: 'rgba(220, 38, 38, 0.08)',
    SURFACE: '#ffffff',
    GRID_LINE: '#f1f5f9',
    GRID_MAJOR: '#fee2e2',
    AXIS_BG: '#ffffff',
    AXIS_BORDER: '#fecaca',
    AXIS_TEXT: '#64748b',
    AXIS_WIDTH_DESKTOP: 78,
    AXIS_WIDTH_MOBILE: 64,
    TRAIL_SPACING_PX: 4,
    ARROW_X_RATIO_DESKTOP: 0.25,
    ARROW_X_RATIO_MOBILE: 0.28
  }),
  THEME_DARK: Object.freeze({
    RED_PRIMARY: '#f87171',
    RED_DARK_WARM: '#fca5a5',
    RED_DEEP_WARM: '#7f1d1d',
    RED_SOFT_FILL: 'rgba(248, 113, 113, 0.14)',
    SURFACE: '#0f0a0a',
    GRID_LINE: '#1e1414',
    GRID_MAJOR: '#3a1f1f',
    AXIS_BG: '#120b0b',
    AXIS_BORDER: '#3a1f1f',
    AXIS_TEXT: '#94a3b8',
    AXIS_WIDTH_DESKTOP: 78,
    AXIS_WIDTH_MOBILE: 64,
    TRAIL_SPACING_PX: 4,
    ARROW_X_RATIO_DESKTOP: 0.25,
    ARROW_X_RATIO_MOBILE: 0.28
  }),
  SIREN: Object.freeze({
    MIN_HZ: 1.8,
    MAX_HZ: 4.2,
    FREQ_HIGH: 880,
    FREQ_LOW: 660
  }),
  STORAGE_KEYS: Object.freeze({
    LANG: 'flappy_idr_lang_v3',
    BEST_RATE: 'flappy_idr_best_v3',
    MUTED: 'flappy_idr_muted_v3',
    LEADERBOARD: 'flappy_idr_leaderboard_v1'
  })
});
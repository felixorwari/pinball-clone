// World units are roughly centimetres. Physics is 2D: x across the table, y up the playfield.
export const TABLE = { halfW: 28, halfH: 55 } as const;
export const BALL_RADIUS = 1.35;
export const WALL_T = 2;
export const WALL_H = 3;

/** Gravity along the tilted playfield (real tables: ~g*sin(6.5deg) = 110; higher feels livelier). */
export const GRAVITY = 210;
export const PHYS_DT = 1 / 240;
export const MAX_STEPS_PER_FRAME = 32;
export const MAX_BALL_SPEED = 420;

export const DRAIN_Y = -57;
export const LANE = { minX: 22.5, maxY: -40, startX: 24.75, startY: -49.6 } as const;

export const FLIPPER_UP_SPEED = 22; // rad/s
export const FLIPPER_DOWN_SPEED = 11; // rad/s

export const BUMPER_KICK = 115;
export const BUMPER_COOLDOWN = 0.08;

export const LAUNCH_MIN = 120;
export const LAUNCH_MAX = 285;
export const CHARGE_TIME = 1.0; // seconds to full power
export const BALLS_PER_GAME = 3;

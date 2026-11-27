// The screenshot scenes behind ?shot=cover|cruise|mission|cockpit. Each one
// plays the real rules forward from a fresh seeded world, steered by a simple
// autopilot (bank toward the next ring, pitch to hold altitude, throttle to
// cruise), so the frame is what a real flight looks like and the same seed
// always gives the same frame.

import { STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Steer toward the next ring: bank into the turn, hold altitude, cruise throttle. */
function autopilot(world) {
  const plane = world.plane;
  const state = world.state;
  const ring = state.rings[state.ringIndex];
  if (!ring) return { turn: 0, pitch: 0, throttle: 0 };
  const dx = ring.x - plane.x;
  const dz = ring.z - plane.z;
  const wantHeading = Math.atan2(dx, dz);
  let diff = wantHeading - plane.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = Math.max(-1, Math.min(1, diff * 1.6));
  const targetAlt = ring.alt || 150;
  const pitch = Math.max(-1, Math.min(1, (targetAlt - plane.alt) * 0.02));
  const throttle = plane.throttle < 0.72 ? 1 : 0;
  return { turn, pitch, throttle };
}

/**
 * Set `world` to the named scene and return the screen to draw, the camera and
 * the best score to show. Any unknown name stages the cover.
 */
export function stageShot(name, world) {
  const scenes = {
    cover: { mission: 0, seconds: 26, camera: 'chase' },
    cruise: { mission: 1, seconds: 34, camera: 'chase' },
    mission: { mission: 0, seconds: 52, camera: 'chase' },
    cockpit: { mission: 2, seconds: 20, camera: 'cockpit' },
  };
  const scene = scenes[name] ?? scenes.cover;
  world.reset(scene.mission);
  // Lift off first: full throttle, gentle pull, until she is flying.
  for (let i = 0; i < 12 / STEP; i += 1) {
    world.step(STEP, { turn: 0, pitch: 0.6, throttle: 1 }, false);
    if (world.plane.airborne && world.plane.alt > 40) break;
  }
  const steps = Math.floor(scene.seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.over) break;
    world.step(STEP, autopilot(world), false);
  }
  return { screen: SCREEN_PLAY, camera: scene.camera, best: world.state.score };
}

export { SCREEN_TITLE };

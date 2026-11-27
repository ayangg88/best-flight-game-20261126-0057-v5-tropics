// The seaplane's flight model: throttle, speed, bank, pitch, stall, gusts and
// fuel. It knows nothing about islands or missions — only how a plane flies.

import { GUST, PLANE } from './config.js';

export const EVENT_STALL = 1;
export const EVENT_TOUCHDOWN = 2;
export const EVENT_CRASH = 4;
export const EVENT_FUEL_EMPTY = 8;
export const EVENT_REFUEL = 16;

function clamp(value, min, max) {
  return value < min ? min : value > max ? value : value;
}

/**
 * Make a fresh plane, sitting on the lagoon by the home dock, nose into the breeze.
 * `onWater(x, z)` answers whether a point is open water (for safe landings).
 */
export function createPlane(onWater) {
  const plane = {
    x: 0,
    z: -900,
    alt: 0,
    heading: 0,
    speed: 0,
    throttle: 0,
    pitch: 0,
    bank: 0,
    fuel: PLANE.fuelStart,
    damage: 0,
    airborne: false,
    stalled: false,
    /** Seconds since the last touchdown message, so it fires once per landing. */
    touchCooldown: 0,
    /** The breeze right now, for the HUD windsock. */
    windX: 0,
    windZ: 0,
  };

  function reset() {
    plane.x = 0;
    plane.z = -900;
    plane.alt = 0;
    plane.heading = 0;
    plane.speed = 0;
    plane.throttle = 0;
    plane.pitch = 0;
    plane.bank = 0;
    plane.fuel = PLANE.fuelStart;
    plane.damage = 0;
    plane.airborne = false;
    plane.stalled = false;
    plane.touchCooldown = 0;
  }

  /**
   * One fixed step. `stick` is { turn: -1..1, pitch: -1..1, throttle: -1..1 }.
   * Returns event flags (stall, touchdown, crash, fuel empty, refuel).
   */
  function step(dt, stick, elapsed, nearDock) {
    let events = 0;
    const wasAirborne = plane.airborne;

    // The sea breeze swings slowly and pushes the plane sideways.
    const gustAngle = Math.sin(elapsed * GUST.swing) * 1.4 + Math.sin(elapsed * 0.031) * 0.8;
    plane.windX = Math.cos(gustAngle) * GUST.strength;
    plane.windZ = Math.sin(gustAngle) * GUST.strength;

    // Throttle: the stick nudges it up or down, never past its stops.
    plane.throttle = clamp(plane.throttle + stick.throttle * dt * 0.55, 0, 1);
    const targetSpeed = PLANE.minSpeed + plane.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
    const deadStick = plane.fuel <= 0;
    const effectiveTarget = deadStick ? 0 : targetSpeed;
    plane.speed += clamp(effectiveTarget - plane.speed, -PLANE.accel * dt, PLANE.accel * dt);
    if (plane.speed < 0) plane.speed = 0;

    // Fuel burns faster the harder the engine works; empty means gliding only.
    const burn = PLANE.fuelBurnIdle + plane.throttle * (PLANE.fuelBurnFull - PLANE.fuelBurnIdle);
    if (plane.fuel > 0) {
      plane.fuel = Math.max(0, plane.fuel - burn * dt);
      if (plane.fuel === 0) events |= EVENT_FUEL_EMPTY;
    }

    // Bank answers the stick and the nose follows the bank.
    const bankTarget = stick.turn * PLANE.maxBank;
    plane.bank += clamp(bankTarget - plane.bank, -PLANE.bankRate * dt, PLANE.bankRate * dt);
    plane.heading += plane.bank * PLANE.turnRate * dt * (0.35 + 0.65 * (plane.speed / PLANE.maxSpeed));

    // Pitch: pull up to climb, push down to dive; mushy when slow.
    const authority = clamp(plane.speed / PLANE.stallSpeed, 0.25, 1);
    plane.pitch = clamp(plane.pitch + stick.pitch * dt * 1.6, -0.5, 0.55);
    plane.pitch *= 1 - 0.12 * dt;

    // Stall: below flying speed the wing quits and she sinks, nose down.
    plane.stalled = plane.airborne && plane.speed < PLANE.stallSpeed;
    let vertical = plane.pitch * PLANE.climbRate * authority;
    if (plane.stalled) {
      vertical = -PLANE.stallSink;
      plane.pitch = Math.max(plane.pitch - dt * 0.4, -0.35);
      events |= EVENT_STALL;
    }

    // Move: forward along the heading, plus the breeze, plus the climb or sink.
    const forwardX = Math.sin(plane.heading);
    const forwardZ = Math.cos(plane.heading);
    plane.x += (forwardX * plane.speed + plane.windX * 0.35) * dt;
    plane.z += (forwardZ * plane.speed + plane.windZ * 0.35) * dt;
    plane.alt += vertical * dt;

    // Lift-off: enough speed and a little pull and she leaves the water.
    if (!plane.airborne && plane.speed > 26 && plane.pitch > 0.12) {
      plane.airborne = true;
      plane.alt = Math.max(plane.alt, 2);
    }

    // Water contact: a gentle touchdown on open water is a landing; a fast or
    // dry-land impact is a crash.
    if (plane.alt <= 0) {
      plane.alt = 0;
      const wasFlying = wasAirborne && plane.speed > 4;
      if (wasFlying && plane.touchCooldown <= 0) {
        if (plane.speed <= PLANE.safeTouchSpeed && onWater(plane.x, plane.z)) {
          events |= EVENT_TOUCHDOWN;
        } else if (plane.speed > PLANE.crashSpeed || !onWater(plane.x, plane.z)) {
          plane.damage = 100;
          events |= EVENT_CRASH;
        } else {
          // A firm but survivable splash: she bounces, floats scuffed.
          plane.damage = Math.min(100, plane.damage + 25);
          events |= EVENT_TOUCHDOWN;
        }
        plane.touchCooldown = 2;
      }
      plane.airborne = false;
      plane.pitch = 0;
      // Drag on the water bleeds speed fast; a beached plane stops dead.
      plane.speed = Math.max(0, plane.speed - (onWater(plane.x, plane.z) ? 14 : 60) * dt);
    }
    if (plane.touchCooldown > 0) plane.touchCooldown -= dt;

    // Refuel: moored slow beside a floating dock, the tank fills again.
    if (nearDock && !plane.airborne && plane.speed < 12 && plane.fuel < 100) {
      plane.fuel = Math.min(100, plane.fuel + 22 * dt);
      events |= EVENT_REFUEL;
    }

    // Stay inside the charted sea.
    const bound = 2900;
    plane.x = clamp(plane.x, -bound, bound);
    plane.z = clamp(plane.z, -bound, bound);
    return events;
  }

  reset();
  return { plane, reset, step };
}

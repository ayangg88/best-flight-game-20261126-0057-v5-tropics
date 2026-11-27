// The archipelago and the missions: seeded islands, reefs, docks, rings and
// landing circles, plus score, timers and the rules that turn flying into points.
// Drawing lives in render.js; this file only decides what is where and what counts.

import { MISSIONS, PLANE, WORLD_SIZE } from './config.js';
import { createPlane, EVENT_CRASH, EVENT_FUEL_EMPTY, EVENT_REFUEL, EVENT_STALL, EVENT_TOUCHDOWN } from './plane.js';
import { randomRange } from './random.js';

export const EVENT_RING = 1;
export const EVENT_MISSION_DONE = 2;
export const EVENT_LANDING_SCORED = 4;
export const EVENT_OVER = 8;
export const EVENT_LOW_FUEL = 16;
export const EVENT_STALL_WARN = 32;

const RING_RADIUS = 30;
const LANDING_RADIUS = 55;

/** True when (x, z) is open water — outside every island's sand. */
function waterAt(islands, x, z) {
  for (let i = 0; i < islands.length; i += 1) {
    const island = islands[i];
    const dx = x - island.x;
    const dz = z - island.z;
    if (dx * dx + dz * dz < island.r * island.r) return false;
  }
  return true;
}

function buildArchipelago(random) {
  const islands = [];
  // The home island, big, with the white-sand airstrip, near the south edge.
  islands.push({ x: 0, z: -1100, r: 420, palms: 26, strip: true, reef: 0.9 });
  const spots = [
    [1400, -700, 260], [-1500, -300, 300], [900, 900, 240], [-800, 1400, 280],
    [2100, 1200, 200], [-2100, 900, 230], [300, 2100, 260], [-1400, -1600, 190],
    [2400, -1400, 180], [-2400, -1900, 210],
  ];
  for (let i = 0; i < spots.length; i += 1) {
    const spot = spots[i];
    islands.push({
      x: spot[0] + randomRange(random, -90, 90),
      z: spot[1] + randomRange(random, -90, 90),
      r: spot[2],
      palms: 8 + Math.floor(random() * 14),
      strip: i === 2 || i === 5,
      reef: 0.4 + random() * 0.6,
    });
  }
  // Coral patches in the shallows: lighter water the renderer shows through.
  const reefs = [];
  for (let i = 0; i < 26; i += 1) {
    const island = islands[Math.floor(random() * islands.length)];
    const angle = random() * Math.PI * 2;
    const dist = island.r + randomRange(random, 60, 320);
    reefs.push({
      x: island.x + Math.cos(angle) * dist,
      z: island.z + Math.sin(angle) * dist,
      r: randomRange(random, 40, 130),
      tone: random(),
    });
  }
  // Fishing boats drifting between the islands.
  const boats = [];
  for (let i = 0; i < 7; i += 1) {
    boats.push({
      x: randomRange(random, -2200, 2200),
      z: randomRange(random, -2000, 2000),
      heading: random() * Math.PI * 2,
      speed: randomRange(random, 2, 5),
      hull: i % 2 === 0 ? '#e8502e' : '#2f7fc9',
    });
  }
  // Floating fuel docks, moored in calm water near the home island and two others.
  const docks = [
    { x: 260, z: -820, heading: 0.4 },
    { x: 1180, z: 620, heading: -0.9 },
    { x: -980, z: 1180, heading: 1.8 },
  ];
  // Puffy trade-wind clouds, fixed in the sky.
  const clouds = [];
  for (let i = 0; i < 14; i += 1) {
    clouds.push({
      x: randomRange(random, -2800, 2800),
      z: randomRange(random, -2800, 2800),
      y: randomRange(random, 320, 520),
      size: randomRange(random, 90, 220),
    });
  }
  return { islands, reefs, boats, docks, clouds };
}

/** Rings for a mission, hung in the sky over the islands in a sensible order. */
function buildRings(random, mission, islands) {
  const rings = [];
  if (mission.id === 'lagoon') {
    // Landing circles on the water, marked by buoys, not sky rings.
    const spots = [
      { x: 620, z: -420, r: LANDING_RADIUS },
      { x: -700, z: 700, r: LANDING_RADIUS },
      { x: 1500, z: 1500, r: LANDING_RADIUS },
    ];
    for (const spot of spots) rings.push({ ...spot, alt: 0, done: false, scored: 0 });
    return rings;
  }
  const order = mission.id === 'cargo'
    ? [3, 1, 5, 2]
    : [1, 4, 2, 6, 3, 7];
  for (let i = 0; i < mission.rings; i += 1) {
    const island = islands[order[i % order.length]];
    const angle = random() * Math.PI * 2;
    rings.push({
      x: island.x + Math.cos(angle) * (island.r + 260),
      z: island.z + Math.sin(angle) * (island.r + 260),
      alt: mission.id === 'cargo' ? 150 + randomRange(random, -30, 60) : 120 + randomRange(random, -20, 40),
      r: RING_RADIUS,
      done: false,
      scored: 0,
    });
  }
  return rings;
}

export function createWorld(random) {
  const geo = buildArchipelago(random);
  const planeApi = createPlane((x, z) => waterAt(geo.islands, x, z));
  const plane = planeApi.plane;

  const state = {
    missionIndex: 0,
    mission: MISSIONS[0],
    rings: [],
    ringIndex: 0,
    score: 0,
    deliveries: 0,
    elapsed: 0,
    timeLeft: MISSIONS[0].timeLimit,
    over: false,
    won: false,
    message: '',
    messageTimer: 0,
    lowFuelWarned: false,
    bestLanding: 0,
    /** The last scored event, for the HUD flash. */
    flash: '',
    flashTimer: 0,
  };

  function reset(missionIndex) {
    state.missionIndex = missionIndex;
    state.mission = MISSIONS[missionIndex];
    state.rings = buildRings(random, state.mission, geo.islands);
    state.ringIndex = 0;
    state.score = 0;
    state.deliveries = 0;
    state.elapsed = 0;
    state.timeLeft = state.mission.timeLimit;
    state.over = false;
    state.won = false;
    state.message = `${state.mission.name} — ${state.mission.blurb}`;
    state.messageTimer = 5;
    state.lowFuelWarned = false;
    state.bestLanding = 0;
    state.flash = '';
    state.flashTimer = 0;
    planeApi.reset();
  }

  function nearestDock() {
    let best = null;
    let bestDist = 90;
    for (const dock of geo.docks) {
      const dx = plane.x - dock.x;
      const dz = plane.z - dock.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < bestDist) {
        bestDist = dist;
        best = dock;
      }
    }
    return best;
  }

  function ringDistance(ring) {
    const dx = plane.x - ring.x;
    const dy = plane.alt - ring.alt;
    const dz = plane.z - ring.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /**
   * One fixed step. `stick` is the pilot's input. Returns event flags for the
   * caller (sound, announcements). The title screen calls it with `harmless`
   * set: the plane flies itself and nothing scores.
   */
  function step(dt, stick, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    if (!harmless) state.timeLeft -= dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (state.flashTimer > 0) state.flashTimer -= dt;

    // Boats drift slowly along their headings.
    for (const boat of geo.boats) {
      boat.x += Math.sin(boat.heading) * boat.speed * dt;
      boat.z += Math.cos(boat.heading) * boat.speed * dt;
      if (Math.abs(boat.x) > 2700 || Math.abs(boat.z) > 2700) boat.heading += Math.PI * 0.8;
    }

    const dock = nearestDock();
    const planeEvents = planeApi.step(dt, stick, state.elapsed, dock !== null);
    if (planeEvents & EVENT_CRASH) {
      state.over = true;
      state.won = false;
      state.message = plane.fuel <= 0
        ? 'Out of fuel — she ditched hard. The rescue boat is on its way.'
        : 'Crashed! The floats gave up. Press Space to fly again.';
      events |= EVENT_OVER;
      return events;
    }
    if (planeEvents & EVENT_STALL) events |= EVENT_STALL_WARN;
    if (planeEvents & EVENT_TOUCHDOWN && !harmless) {
      state.message = 'Down safe on the lagoon. Throttle up to lift off again.';
      state.messageTimer = 3;
    }
    if (planeEvents & EVENT_REFUEL && !harmless) {
      state.message = 'Refuelling at the dock…';
      state.messageTimer = 1.5;
    }
    if (planeEvents & EVENT_FUEL_EMPTY && !harmless) {
      state.message = 'Fuel empty! Glide her down to the water or a dock.';
      state.messageTimer = 4;
    }

    if (harmless) return events;

    // Low-fuel warning, once per tank.
    if (plane.fuel < 22 && !state.lowFuelWarned) {
      state.lowFuelWarned = true;
      state.message = 'Low fuel — find a floating dock (yellow roofs on the water).';
      state.messageTimer = 4;
      events |= EVENT_LOW_FUEL;
    }
    if (plane.fuel > 30) state.lowFuelWarned = false;

    // Rings and landing circles.
    const ring = state.rings[state.ringIndex];
    if (ring) {
      if (state.mission.id === 'lagoon') {
        // Score a water landing inside the buoy circle, gently and slow.
        if (!plane.airborne && plane.alt === 0 && plane.speed < PLANE.safeTouchSpeed) {
          const dx = plane.x - ring.x;
          const dz = plane.z - ring.z;
          const dist = Math.sqrt(dx * dx + dz * dz);
          if (dist < ring.r) {
            const precision = Math.max(0.25, 1 - dist / ring.r);
            const points = Math.round(state.mission.ringPoints * precision);
            ring.done = true;
            ring.scored = points;
            state.score += points;
            state.deliveries += 1;
            state.bestLanding = Math.max(state.bestLanding, Math.round(precision * 100));
            state.flash = `+${points} — ${Math.round(precision * 100)}% centred!`;
            state.flashTimer = 2.5;
            state.ringIndex += 1;
            events |= EVENT_LANDING_SCORED;
          }
        }
      } else if (ringDistance(ring) < ring.r) {
        ring.done = true;
        const timeBonus = Math.max(0, Math.round(state.timeLeft / 10)) * 5;
        const points = state.mission.ringPoints + timeBonus;
        ring.scored = points;
        state.score += points;
        state.deliveries += 1;
        state.flash = `+${points} — ring ${state.deliveries} of ${state.mission.rings}!`;
        state.flashTimer = 2.5;
        state.ringIndex += 1;
        events |= EVENT_RING;
      }
    }

    // Mission complete: all rings done.
    if (state.ringIndex >= state.rings.length) {
      state.over = true;
      state.won = true;
      const timeBonus = Math.round(state.timeLeft) * 2;
      state.score += timeBonus;
      state.message = `${state.mission.name} complete! Time bonus +${timeBonus}. Press Space to fly again.`;
      state.messageTimer = 8;
      events |= EVENT_MISSION_DONE | EVENT_OVER;
      return events;
    }

    // Time up: the deliveries are late.
    if (state.timeLeft <= 0) {
      state.over = true;
      state.won = false;
      state.message = 'Time up — the cargo is late. Press Space to try again.';
      events |= EVENT_OVER;
    }
    return events;
  }

  reset(0);
  return {
    state,
    plane,
    geo,
    reset,
    step,
    waterAt: (x, z) => waterAt(geo.islands, x, z),
    WORLD_SIZE,
  };
}

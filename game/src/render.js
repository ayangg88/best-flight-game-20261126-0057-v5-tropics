// Drawing only: the archipelago, the seaplane and the sky, projected from the
// world into a 1280x720 chase or cockpit view. The 1280x720 playfield is scaled
// to fit the window and centred. Flat shapes and canvas text, one tropical style
// throughout: turquoise shallows, coral reefs, white sand, palm islands.

import { FIELD, FONT, PALETTE } from './config.js';
import { drawDashboard, drawHud, drawPanel } from './hud.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Focal length for the projection: bigger means a narrower, flatter view. */
const FOCAL = 620;
/** Where the horizon sits on screen when the nose is level. */
const HORIZON_REST = 330;

const TWO_PI = Math.PI * 2;

/** Deterministic palm placement from an island and palm index (no RNG at draw time). */
function palmSpot(islandIndex, palmIndex, island) {
  const hash = Math.sin(islandIndex * 127.1 + palmIndex * 311.7) * 43758.5453;
  const frac = hash - Math.floor(hash);
  const angle = frac * TWO_PI;
  const dist = 0.25 + ((frac * 7.3) % 1) * 0.6;
  return {
    x: island.x + Math.cos(angle) * island.r * dist,
    z: island.z + Math.sin(angle) * island.r * dist,
    lean: (frac - 0.5) * 0.5,
    size: 0.8 + ((frac * 3.1) % 1) * 0.5,
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align) {
    const key = `${size}`;
    if (!fonts.has(key)) fonts.set(key, `600 ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  /**
   * Project a world point into screen space from a camera at (camX, camY, camZ)
   * looking along `heading`. Returns null when behind the camera.
   */
  function project(x, y, z, cam, heading, horizonY) {
    const dx = x - cam.x;
    const dy = y - cam.y;
    const dz = z - cam.z;
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    const depth = dx * sin + dz * cos;
    if (depth < 8) return null;
    const lateral = dx * cos - dz * sin;
    return {
      x: FIELD.width / 2 + (lateral / depth) * FOCAL,
      y: horizonY - (dy / depth) * FOCAL,
      depth,
      scale: FOCAL / depth,
    };
  }

  function drawSky(plane, horizonY) {
    const sky = context.createLinearGradient(0, 0, 0, horizonY + 40);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, horizonY + 40);
    // Midday sun, high between the mission banner and the fuel panel.
    const sunX = 900;
    const sunY = 84;
    const glow = context.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
    glow.addColorStop(0, PALETTE.sunCore);
    glow.addColorStop(0.25, PALETTE.sun);
    glow.addColorStop(1, 'rgba(255, 243, 176, 0)');
    context.fillStyle = glow;
    context.fillRect(sunX - 140, sunY - 140, 280, 280);
    context.fillStyle = PALETTE.sunCore;
    context.beginPath();
    context.arc(sunX, sunY, 26, 0, TWO_PI);
    context.fill();
  }

  function drawSea(horizonY) {
    const sea = context.createLinearGradient(0, horizonY, 0, FIELD.height);
    sea.addColorStop(0, PALETTE.seaShallow);
    sea.addColorStop(0.35, PALETTE.seaMid);
    sea.addColorStop(1, PALETTE.seaDeep);
    context.fillStyle = sea;
    context.fillRect(0, horizonY, FIELD.width, FIELD.height - horizonY);
    // Sun glitter on the water.
    context.fillStyle = 'rgba(255, 255, 255, 0.25)';
    for (let i = 0; i < 24; i += 1) {
      const gx = 640 + Math.sin(i * 12.9898) * 420;
      const gy = horizonY + 30 + ((i * 53) % 300);
      context.fillRect(gx, gy, 26 - (i % 4) * 4, 2);
    }
  }

  function drawClouds(geo, cam, heading, horizonY) {
    for (const cloud of geo.clouds) {
      const p = project(cloud.x, cloud.y, cloud.z, cam, heading, horizonY);
      if (!p || p.y > horizonY + 20) continue;
      const r = cloud.size * p.scale * 0.5;
      if (r < 4) continue;
      context.fillStyle = 'rgba(255, 255, 255, 0.92)';
      context.beginPath();
      context.ellipse(p.x, p.y, r, r * 0.38, 0, 0, TWO_PI);
      context.ellipse(p.x - r * 0.55, p.y + r * 0.1, r * 0.6, r * 0.28, 0, 0, TWO_PI);
      context.ellipse(p.x + r * 0.55, p.y + r * 0.08, r * 0.65, r * 0.3, 0, 0, TWO_PI);
      context.fill();
    }
  }

  function drawReefs(geo, cam, heading, horizonY) {
    const sorted = [...geo.reefs].sort((a, b) => {
      const da = (a.x - cam.x) * Math.sin(heading) + (a.z - cam.z) * Math.cos(heading);
      const db = (b.x - cam.x) * Math.sin(heading) + (b.z - cam.z) * Math.cos(heading);
      return db - da;
    });
    for (const reef of sorted) {
      const p = project(reef.x, 0, reef.z, cam, heading, horizonY);
      if (!p || p.y < horizonY - 4) continue;
      const rx = reef.r * p.scale;
      if (rx < 3) continue;
      context.fillStyle = reef.tone > 0.5 ? 'rgba(127, 227, 200, 0.55)' : 'rgba(14, 143, 122, 0.4)';
      context.beginPath();
      context.ellipse(p.x, p.y, rx, rx * 0.3, 0, 0, TWO_PI);
      context.fill();
    }
  }

  function drawIsland(island, index, cam, heading, horizonY) {
    const p = project(island.x, 4, island.z, cam, heading, horizonY);
    if (!p || p.y < horizonY - 30) return;
    const rx = island.r * p.scale;
    if (rx < 4) return;
    const ry = rx * 0.34;
    // Wet sand rim, then dry sand, then the green heart.
    context.fillStyle = PALETTE.sandWet;
    context.beginPath();
    context.ellipse(p.x, p.y, rx, ry, 0, 0, TWO_PI);
    context.fill();
    context.fillStyle = PALETTE.sand;
    context.beginPath();
    context.ellipse(p.x, p.y, rx * 0.92, ry * 0.88, 0, 0, TWO_PI);
    context.fill();
    context.fillStyle = PALETTE.palmDark;
    context.beginPath();
    context.ellipse(p.x, p.y - ry * 0.08, rx * 0.62, ry * 0.55, 0, 0, TWO_PI);
    context.fill();
    context.fillStyle = PALETTE.palmLeaf;
    context.beginPath();
    context.ellipse(p.x - rx * 0.08, p.y - ry * 0.14, rx * 0.5, ry * 0.42, 0, 0, TWO_PI);
    context.fill();
    // Palm trees: a trunk line and a leaf star each.
    for (let i = 0; i < island.palms; i += 1) {
      const spot = palmSpot(index, i, island);
      const sp = project(spot.x, 4, spot.z, cam, heading, horizonY);
      if (!sp) continue;
      const s = spot.size * p.scale * 14;
      if (s < 2) continue;
      context.strokeStyle = PALETTE.palmTrunk;
      context.lineWidth = Math.max(1, s * 0.12);
      context.beginPath();
      context.moveTo(sp.x, sp.y);
      context.lineTo(sp.x + spot.lean * s, sp.y - s);
      context.stroke();
      context.fillStyle = PALETTE.palmLeaf;
      for (let frond = 0; frond < 5; frond += 1) {
        const a = (frond / 5) * TWO_PI + spot.lean;
        context.beginPath();
        context.ellipse(
          sp.x + spot.lean * s + Math.cos(a) * s * 0.55,
          sp.y - s + Math.sin(a) * s * 0.3,
          s * 0.55, s * 0.2, a, 0, TWO_PI,
        );
        context.fill();
      }
    }
    // White-sand airstrip on the bigger islands.
    if (island.strip) drawStrip(island, cam, heading, horizonY);
  }

  function drawStrip(island, cam, heading, horizonY) {
    const halfLen = 300;
    const halfWid = 16;
    const corners = [
      [island.x - halfLen, island.z - halfWid],
      [island.x + halfLen, island.z - halfWid],
      [island.x + halfLen, island.z + halfWid],
      [island.x - halfLen, island.z + halfWid],
    ];
    const pts = corners.map(([x, z]) => project(x, 5, z, cam, heading, horizonY));
    if (pts.some((pt) => pt === null)) return;
    context.fillStyle = PALETTE.runway;
    context.beginPath();
    context.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i += 1) context.lineTo(pts[i].x, pts[i].y);
    context.closePath();
    context.fill();
    // Centre dashes.
    context.strokeStyle = PALETTE.runwayMark;
    context.lineWidth = 2;
    context.beginPath();
    for (let t = -240; t <= 240; t += 80) {
      const a = project(island.x + t, 5, island.z, cam, heading, horizonY);
      const b = project(island.x + t + 40, 5, island.z, cam, heading, horizonY);
      if (!a || !b) continue;
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
    }
    context.stroke();
  }

  function drawBoat(boat, cam, heading, horizonY) {
    const p = project(boat.x, 1, boat.z, cam, heading, horizonY);
    if (!p || p.y < horizonY) return;
    const s = p.scale * 9;
    if (s < 2) return;
    context.save();
    context.translate(p.x, p.y);
    context.rotate(Math.atan2(Math.sin(boat.heading - heading), Math.cos(boat.heading - heading)) * 0.4);
    context.fillStyle = boat.hull;
    context.beginPath();
    context.ellipse(0, 0, s * 1.6, s * 0.5, 0, 0, TWO_PI);
    context.fill();
    context.fillStyle = '#fff8e6';
    context.fillRect(-s * 0.5, -s * 0.9, s, s * 0.5);
    context.restore();
  }

  function drawDock(dock, cam, heading, horizonY) {
    const p = project(dock.x, 1, dock.z, cam, heading, horizonY);
    if (!p || p.y < horizonY) return;
    const s = p.scale * 26;
    if (s < 4) return;
    context.fillStyle = PALETTE.dock;
    context.beginPath();
    context.ellipse(p.x, p.y, s, s * 0.32, 0, 0, TWO_PI);
    context.fill();
    context.fillStyle = PALETTE.dockRoof;
    context.beginPath();
    context.ellipse(p.x, p.y - s * 0.35, s * 0.5, s * 0.18, 0, 0, TWO_PI);
    context.fill();
    context.fillStyle = '#fff8e6';
    text('FUEL', p.x, p.y - s * 0.6, Math.max(10, s * 0.28), '#fff8e6', 'center');
  }

  function drawRing(ring, cam, heading, horizonY, isNext, missionId) {
    if (ring.done) return;
    if (missionId === 'lagoon') {
      const p = project(ring.x, 1, ring.z, cam, heading, horizonY);
      if (!p || p.y < horizonY) return;
      const rx = ring.r * p.scale;
      if (rx < 3) return;
      context.strokeStyle = isNext ? PALETTE.buoy : 'rgba(255, 90, 60, 0.4)';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(p.x, p.y, rx, rx * 0.3, 0, 0, TWO_PI);
      context.stroke();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TWO_PI;
        const bx = p.x + Math.cos(a) * rx;
        const by = p.y + Math.sin(a) * rx * 0.3;
        context.fillStyle = PALETTE.buoy;
        context.beginPath();
        context.arc(bx, by, Math.max(3, rx * 0.06), 0, TWO_PI);
        context.fill();
      }
      return;
    }
    const p = project(ring.x, ring.alt, ring.z, cam, heading, horizonY);
    if (!p || p.depth < 60) return;
    const r = Math.min(ring.r * p.scale, 230);
    if (r < 4) return;
    const pulse = 1 + Math.sin(performance.now() / 300) * 0.05;
    context.save();
    context.translate(p.x, p.y);
    context.scale(pulse, pulse);
    if (isNext) {
      const glow = context.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.5);
      glow.addColorStop(0, 'rgba(255, 207, 61, 0.25)');
      glow.addColorStop(1, 'rgba(255, 207, 61, 0)');
      context.fillStyle = glow;
      context.fillRect(-r * 1.6, -r * 1.6, r * 3.2, r * 3.2);
    }
    context.strokeStyle = isNext ? PALETTE.ring : 'rgba(255, 207, 61, 0.45)';
    context.lineWidth = Math.max(2, r * 0.14);
    context.beginPath();
    context.arc(0, 0, r, 0, TWO_PI);
    context.stroke();
    context.strokeStyle = isNext ? PALETTE.ringGlow : 'rgba(255, 157, 46, 0.4)';
    context.lineWidth = Math.max(1, r * 0.05);
    context.beginPath();
    context.arc(0, 0, r * 0.82, 0, TWO_PI);
    context.stroke();
    context.restore();
  }

  /** The seaplane from behind, banked with the turn, sitting low in the frame. */
  function drawPlane(plane, horizonY) {
    const cx = FIELD.width / 2;
    const cy = 512;
    const size = 1;
    context.save();
    context.translate(cx, cy);
    context.rotate(-plane.bank * 0.55);
    context.scale(size, size);
    // Soft shadow on the water when she is low.
    if (plane.alt < 60) {
      context.fillStyle = `rgba(6, 60, 70, ${0.28 * (1 - plane.alt / 60)})`;
      context.beginPath();
      context.ellipse(0, 88 - plane.alt * 0.6, 74, 12, 0, 0, TWO_PI);
      context.fill();
    }
    // Floats.
    context.fillStyle = PALETTE.planeFloat;
    context.beginPath();
    context.roundRect(-52, 52, 20, 12, 6);
    context.roundRect(32, 52, 20, 12, 6);
    context.fill();
    context.strokeStyle = '#8c2f16';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-42, 52);
    context.lineTo(-30, 26);
    context.moveTo(42, 52);
    context.lineTo(30, 26);
    context.stroke();
    // Tail fin and stabilisers.
    context.fillStyle = PALETTE.planeBody;
    context.beginPath();
    context.moveTo(-8, -78);
    context.lineTo(8, -78);
    context.lineTo(14, -46);
    context.lineTo(-14, -46);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.planeWing;
    context.fillRect(-64, -52, 128, 12);
    // Fuselage, nose away from the camera.
    const body = context.createLinearGradient(-26, 0, 26, 0);
    body.addColorStop(0, '#e85f2e');
    body.addColorStop(0.5, PALETTE.planeBody);
    body.addColorStop(1, '#e85f2e');
    context.fillStyle = body;
    context.beginPath();
    context.roundRect(-26, -46, 52, 96, 22);
    context.fill();
    // Belly stripe and cockpit glass catching the sun.
    context.fillStyle = PALETTE.planeBelly;
    context.beginPath();
    context.roundRect(-26, 18, 52, 22, 10);
    context.fill();
    context.fillStyle = PALETTE.planeGlass;
    context.beginPath();
    context.roundRect(-16, -40, 32, 22, 10);
    context.fill();
    context.fillStyle = 'rgba(255, 255, 255, 0.7)';
    context.beginPath();
    context.roundRect(-12, -38, 10, 18, 5);
    context.fill();
    // Main wings with sunlit tips.
    context.fillStyle = PALETTE.planeWing;
    context.beginPath();
    context.roundRect(-118, -6, 236, 20, 9);
    context.fill();
    context.fillStyle = '#fff3e0';
    context.beginPath();
    context.roundRect(-118, -6, 16, 20, 8);
    context.roundRect(102, -6, 16, 20, 8);
    context.fill();
    // Propeller blur: she is flying away from us, so it is a faint disc ahead.
    context.fillStyle = 'rgba(255, 255, 255, 0.18)';
    context.beginPath();
    context.arc(0, -52, 20, 0, TWO_PI);
    context.fill();
    context.restore();
  }

  /** The nose and the lit dashboard of the cockpit view. */
  function drawCockpitNose(plane) {
    const cx = FIELD.width / 2;
    context.fillStyle = PALETTE.planeBody;
    context.beginPath();
    context.moveTo(cx - 150, FIELD.height);
    context.quadraticCurveTo(cx - 90, 620, cx, 596);
    context.quadraticCurveTo(cx + 90, 620, cx + 150, FIELD.height);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.planeGlass;
    context.beginPath();
    context.ellipse(cx, 636, 46, 14, 0, 0, TWO_PI);
    context.fill();
    drawDashboard(context, plane, FIELD);
  }

  /**
   * Paint one frame: the world, then the HUD or a panel for the screen.
   * `camera` is 'chase' or 'cockpit'.
   */
  function draw(world, screen, best, camera, bestTimes) {
    const plane = world.plane;
    const state = world.state;
    const geo = world.geo;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0a7d8c';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    const horizonY = HORIZON_REST - plane.pitch * 420 - plane.alt * 0.02;
    const heading = plane.heading;
    const cam = camera === 'cockpit'
      ? { x: plane.x, y: plane.alt + 3, z: plane.z }
      : {
        x: plane.x - Math.sin(heading) * 30,
        y: plane.alt + 9,
        z: plane.z - Math.cos(heading) * 30,
      };

    drawSky(plane, horizonY);
    drawClouds(geo, cam, heading, horizonY);
    drawSea(horizonY);
    drawReefs(geo, cam, heading, horizonY);

    const islandOrder = geo.islands
      .map((island, i) => ({ island, i, depth: (island.x - cam.x) * Math.sin(heading) + (island.z - cam.z) * Math.cos(heading) }))
      .sort((a, b) => b.depth - a.depth);
    for (const entry of islandOrder) drawIsland(entry.island, entry.i, cam, heading, horizonY);

    const boatOrder = [...geo.boats].sort((a, b) => {
      const da = (a.x - cam.x) * Math.sin(heading) + (a.z - cam.z) * Math.cos(heading);
      const db = (b.x - cam.x) * Math.sin(heading) + (b.z - cam.z) * Math.cos(heading);
      return db - da;
    });
    for (const boat of boatOrder) drawBoat(boat, cam, heading, horizonY);
    for (const dock of geo.docks) drawDock(dock, cam, heading, horizonY);

    const ringOrder = state.rings
      .map((ring, i) => ({ ring, i, depth: (ring.x - cam.x) * Math.sin(heading) + (ring.z - cam.z) * Math.cos(heading) }))
      .sort((a, b) => b.depth - a.depth);
    for (const entry of ringOrder) {
      drawRing(entry.ring, cam, heading, horizonY, entry.i === state.ringIndex, state.mission.id);
    }

    if (camera === 'cockpit') drawCockpitNose(plane);
    else drawPlane(plane, horizonY);

    if (screen === SCREEN_TITLE) {
      drawPanel(context, 'TURQUOISE ISLAND HOPPER', [
        'A seaplane, a turquoise archipelago, three ways to earn your wings.',
        '1  Cargo Hop — timed deliveries through the gold rings',
        '2  Reef Tour — six rings over the coral shallows',
        '3  Lagoon Landing — set her down inside the buoy circles',
        'Fly: ← → bank  •  ↑ ↓ pitch  •  Shift / Ctrl throttle  •  C camera  •  P pause',
        'Fuel burns — refuel at the yellow-roofed floating docks.',
        `Best score ${best}${bestTimes ? `  •  Best cargo ${bestTimes.cargo || '—'}` : ''}`,
      ], 'Press Space or click to fly', FIELD, text);
      return;
    }
    drawHud(context, world, camera, FIELD, text);
    if (screen === SCREEN_PAUSED) {
      drawPanel(context, 'Paused', ['The trade wind waits for no one — except now.'], 'Press P to keep flying', FIELD, text);
    } else if (screen === SCREEN_OVER) {
      const title = state.won ? 'Mission complete!' : 'Flight over';
      const lines = [
        `${state.mission.name} — Score ${state.score}`,
        state.won ? `Deliveries ${state.deliveries} of ${state.mission.rings}  •  Best ${best}` : state.message,
        state.mission.id === 'lagoon' ? `Best landing ${state.bestLanding}% centred` : '',
      ].filter((line) => line !== '');
      drawPanel(context, title, lines, 'Press Space or click to fly again', FIELD, text);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

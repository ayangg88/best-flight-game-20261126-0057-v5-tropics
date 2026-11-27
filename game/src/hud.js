// The glass HUD and the lit cockpit dashboard: altitude, speed and heading
// always in view, plus fuel, throttle, timer, score, the compass strip and the
// next-ring distance. Nothing here touches the simulation.

import { FIELD as _FIELD, PALETTE } from './config.js';

const TWO_PI = Math.PI * 2;

function glassPanel(context, x, y, w, h) {
  context.fillStyle = PALETTE.panel;
  context.strokeStyle = PALETTE.panelEdge;
  context.lineWidth = 1;
  context.beginPath();
  context.roundRect(x, y, w, h, 12);
  context.fill();
  context.stroke();
}

function bar(context, x, y, w, h, fraction, color, bg) {
  context.fillStyle = bg;
  context.beginPath();
  context.roundRect(x, y, w, h, h / 2);
  context.fill();
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(x, y, Math.max(h, w * Math.max(0, Math.min(1, fraction))), h, h / 2);
  context.fill();
}

function compassLabel(heading) {
  const degrees = ((heading * 180) / Math.PI % 360 + 360) % 360;
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return `${points[Math.round(degrees / 45) % 8]} ${String(Math.round(degrees)).padStart(3, '0')}°`;
}

function formatTime(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

/** A round lit gauge: a labelled dial with a needle and a digital readout. */
function gauge(context, x, y, radius, label, value, max, unit, dangerBelow) {
  context.fillStyle = 'rgba(6, 28, 40, 0.72)';
  context.beginPath();
  context.arc(x, y, radius, 0, TWO_PI);
  context.fill();
  context.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  context.lineWidth = 2;
  context.stroke();
  const fraction = Math.max(0, Math.min(1, value / max));
  const angle = -Math.PI * 0.75 + fraction * Math.PI * 1.5;
  context.strokeStyle = dangerBelow !== undefined && value < dangerBelow ? PALETTE.danger : PALETTE.good;
  context.lineWidth = 4;
  context.beginPath();
  context.arc(x, y, radius - 6, -Math.PI * 0.75, angle);
  context.stroke();
  context.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  context.lineWidth = 2;
  context.beginPath();
  context.arc(x, y, radius - 6, angle, Math.PI * 0.75);
  context.stroke();
  const nx = x + Math.cos(angle) * (radius - 16);
  const ny = y + Math.sin(angle) * (radius - 16);
  context.strokeStyle = '#ffffff';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(nx, ny);
  context.stroke();
  context.fillStyle = PALETTE.text;
  context.font = `700 20px system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(String(Math.round(value)), x, y + 4);
  context.fillStyle = PALETTE.muted;
  context.font = `600 11px system-ui, sans-serif`;
  context.fillText(`${label} ${unit}`, x, y + radius - 14);
}

/** The cockpit dashboard: three lit gauges across the bottom of the screen. */
export function drawDashboard(context, plane, field) {
  const y = field.height - 58;
  gauge(context, 150, y, 46, 'ALT', plane.alt, 400, 'm');
  gauge(context, field.width / 2, y, 46, 'SPD', plane.speed * 3.6, 260, 'km/h');
  gauge(context, field.width - 150, y, 46, 'FUEL', plane.fuel, 100, '%', 22);
  // Throttle lever slot between the gauges.
  const leverX = field.width / 2 - 130;
  context.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(leverX + 8, y - 34);
  context.lineTo(leverX + 8, y + 34);
  context.stroke();
  context.fillStyle = PALETTE.warn;
  context.beginPath();
  context.arc(leverX + 8, y + 30 - plane.throttle * 60, 9, 0, TWO_PI);
  context.fill();
}

/**
 * The glass HUD: ALT / SPD / HDG top left, fuel + throttle + timer + score top
 * right, the mission banner and compass strip across the top centre, and the
 * next-ring distance plus any flash message in the middle.
 */
export function drawHud(context, world, camera, field, text) {
  const plane = world.plane;
  const state = world.state;
  const W = field.width;

  // Top-left instrument block.
  glassPanel(context, 18, 16, 300, 96);
  text('ALT', 36, 44, 13, PALETTE.muted, 'left');
  text(`${Math.round(plane.alt)} m`, 36, 78, 30, PALETTE.text, 'left');
  text('SPD', 136, 44, 13, PALETTE.muted, 'left');
  text(`${Math.round(plane.speed * 3.6)}`, 136, 78, 30, PALETTE.text, 'left');
  text('km/h', 196, 76, 12, PALETTE.muted, 'left');
  text('HDG', 238, 44, 13, PALETTE.muted, 'left');
  text(compassLabel(plane.heading), 238, 78, 20, PALETTE.text, 'left');

  // Top-right fuel, throttle, timer and score.
  glassPanel(context, W - 318, 16, 300, 96);
  text('FUEL', W - 300, 44, 13, PALETTE.muted, 'left');
  bar(context, W - 300, 52, 130, 12, plane.fuel / 100, plane.fuel < 22 ? PALETTE.danger : PALETTE.good, 'rgba(255,255,255,0.18)');
  text(`${Math.round(plane.fuel)}%`, W - 164, 66, 16, PALETTE.text, 'left');
  text('THR', W - 300, 92, 13, PALETTE.muted, 'left');
  bar(context, W - 300, 100, 130, 12, plane.throttle, PALETTE.warn, 'rgba(255,255,255,0.18)');
  text(`${Math.round(plane.throttle * 100)}%`, W - 164, 114, 16, PALETTE.text, 'left');
  text(formatTime(state.timeLeft), W - 36, 56, 30, state.timeLeft < 30 ? PALETTE.danger : PALETTE.text, 'right');
  text(`SCORE ${state.score}`, W - 36, 92, 18, PALETTE.text, 'right');

  // Mission banner + compass strip, top centre.
  glassPanel(context, W / 2 - 210, 16, 420, 44);
  const ring = state.rings[state.ringIndex];
  const ringText = ring
    ? `${state.mission.short}  •  ${state.deliveries}/${state.mission.rings}  •  ${state.mission.id === 'lagoon' ? 'land in the circle' : `next ring ${Math.round(Math.hypot(plane.x - ring.x, plane.alt - ring.alt, plane.z - ring.z))} m`}`
    : `${state.mission.short} — done!`;
  text(ringText, W / 2, 45, 16, PALETTE.text, 'center');

  // Windsock: the sea breeze, as an arrow and a speed.
  const windSpeed = Math.hypot(plane.windX, plane.windZ);
  const windAngle = Math.atan2(plane.windX, plane.windZ);
  const relative = windAngle - plane.heading;
  glassPanel(context, W / 2 - 90, 68, 180, 34);
  context.save();
  context.translate(W / 2 - 62, 85);
  context.rotate(relative);
  context.fillStyle = PALETTE.warn;
  context.beginPath();
  context.moveTo(0, -9);
  context.lineTo(7, 6);
  context.lineTo(-7, 6);
  context.closePath();
  context.fill();
  context.restore();
  text(`WIND ${Math.round(windSpeed * 3.6)} km/h`, W / 2 + 62, 92, 14, PALETTE.muted, 'center');

  // Stall warning, flashing.
  if (plane.stalled) {
    const on = Math.floor(performance.now() / 250) % 2 === 0;
    if (on) text('STALL — NOSE DOWN, THROTTLE UP', W / 2, 150, 24, PALETTE.danger, 'center');
  }

  // Score flash in the middle of the screen.
  if (state.flashTimer > 0 && state.flash) {
    context.globalAlpha = Math.min(1, state.flashTimer);
    text(state.flash, W / 2, 210, 30, PALETTE.ring || '#ffcf3d', 'center');
    context.globalAlpha = 1;
  }

  // Mission message line, under the banner.
  if (state.messageTimer > 0 && state.message) {
    context.globalAlpha = Math.min(1, state.messageTimer);
    text(state.message, W / 2, 118, 16, PALETTE.text, 'center');
    context.globalAlpha = 1;
  }

  // Camera + mission hints along the bottom.
  if (camera === 'chase') {
    text('C cockpit view  •  1/2/3 missions  •  P pause  •  M sound', W / 2, field.height - 16, 14, 'rgba(255,255,255,0.75)', 'center');
  }
}

/** A centred frosted panel for the title, pause and game-over screens. */
export function drawPanel(context, title, lines, prompt, field, text) {
  const width = 640;
  const height = 150 + lines.length * 30 + 70;
  const x = (field.width - width) / 2;
  const y = (field.height - height) / 2;
  context.fillStyle = 'rgba(6, 28, 40, 0.72)';
  context.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  context.lineWidth = 1;
  context.beginPath();
  context.roundRect(x, y, width, height, 18);
  context.fill();
  context.stroke();
  text(title, field.width / 2, y + 58, 40, PALETTE.text, 'center');
  for (let i = 0; i < lines.length; i += 1) {
    text(lines[i], field.width / 2, y + 104 + i * 30, 17, PALETTE.muted, 'center');
  }
  text(prompt, field.width / 2, y + height - 30, 20, '#ffcf3d', 'center');
}

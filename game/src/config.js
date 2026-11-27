// Turquoise Island Hopper — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The archipelago is a square of sea, this many metres across. */
export const WORLD_SIZE = 6000;
/** The sea surface sits at this altitude; islands rise above it. */
export const SEA_LEVEL = 0;

export const PLANE = {
  /** Top speed at full throttle, metres per second. */
  maxSpeed: 74,
  /** Speed at idle throttle. */
  minSpeed: 16,
  /** Below this speed the wing stops flying and the plane sinks. */
  stallSpeed: 24,
  /** How fast the speed chases its throttle target. */
  accel: 9,
  /** Radians of heading change per second at full bank. */
  turnRate: 0.55,
  /** How fast the bank angle answers the stick. */
  bankRate: 2.4,
  /** Maximum bank angle, radians. */
  maxBank: 0.9,
  /** Climb and sink from pitch, metres per second at full stick. */
  climbRate: 16,
  /** Sink rate while stalled. */
  stallSink: 9,
  /** A gentle water touchdown is safe below this speed. */
  safeTouchSpeed: 26,
  /** A hard impact above this speed wrecks the floats. */
  crashSpeed: 34,
  /** Fuel starts full; refuel only at a floating dock. */
  fuelStart: 100,
  /** Fuel burned per second at full throttle. */
  fuelBurnFull: 0.55,
  /** Fuel burned per second at idle. */
  fuelBurnIdle: 0.08,
};

export const GUST = {
  /** Sea-breeze strength, metres per second of sideways push. */
  strength: 7,
  /** How quickly the breeze swings, radians per second of sim time. */
  swing: 0.11,
};

export const MISSIONS = [
  {
    id: 'cargo',
    key: '1',
    name: 'Island Cargo Hop',
    short: 'CARGO HOP',
    blurb: 'Timed deliveries: thread every ring, drop the crate, beat the clock.',
    rings: 4,
    ringPoints: 500,
    timeLimit: 240,
  },
  {
    id: 'reef',
    key: '2',
    name: 'Reef Ring Tour',
    short: 'REEF TOUR',
    blurb: 'Sightseeing over the coral: fly all six reef rings, low and slow.',
    rings: 6,
    ringPoints: 200,
    timeLimit: 300,
  },
  {
    id: 'lagoon',
    key: '3',
    name: 'Lagoon Landing',
    short: 'LAGOON LANDING',
    blurb: 'Set her down on the water inside each buoy circle. Precision pays.',
    rings: 3,
    ringPoints: 400,
    timeLimit: 300,
  },
];

export const PALETTE = {
  skyTop: '#2f8fd0',
  skyMid: '#7cc4e8',
  skyLow: '#cfeef7',
  sun: '#fff3b0',
  sunCore: '#fffbe0',
  seaDeep: '#0a7d8c',
  seaMid: '#12a5a8',
  seaShallow: '#3fd2c0',
  reef: '#7fe3c8',
  reefDeep: '#0e8f7a',
  sand: '#f7e8c3',
  sandWet: '#e8d29a',
  palmTrunk: '#7a5230',
  palmLeaf: '#2f9e5f',
  palmDark: '#1f7a45',
  runway: '#f2ead2',
  runwayMark: '#d94f3d',
  dock: '#e8b64c',
  dockRoof: '#c94f38',
  ring: '#ffcf3d',
  ringGlow: '#ff9d2e',
  buoy: '#ff5a3c',
  planeBody: '#ff7a45',
  planeBelly: '#fff3e0',
  planeWing: '#ffb347',
  planeGlass: '#bfe9ff',
  planeFloat: '#e8502e',
  panel: 'rgba(8, 32, 44, 0.55)',
  panelEdge: 'rgba(255, 255, 255, 0.35)',
  text: '#f4feff',
  muted: '#bfe3ea',
  warn: '#ffb347',
  danger: '#ff5a3c',
  good: '#7fe3a0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score and best times are kept between visits (this browser only). */
export const BEST_KEY = 'island-hopper.best';
export const BEST_TIMES_KEY = 'island-hopper.best-times';

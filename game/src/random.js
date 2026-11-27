// A tiny seeded random source (mulberry32) so the archipelago, the rings and the
// clouds are the same every run for a given seed — screenshots included.

export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [min, max] from the seeded source. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** A value in [min, max) from the seeded source. */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}

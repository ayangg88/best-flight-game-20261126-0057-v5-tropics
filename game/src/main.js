// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and game over. The title screen flies itself over the lagoon as a backdrop.
//
// ?seed=N fixes the archipelago. ?shot=cover|cruise|mission|cockpit (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.

import { BEST_KEY, BEST_TIMES_KEY, MISSIONS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_LANDING_SCORED, EVENT_MISSION_DONE, EVENT_OVER, EVENT_RING } from './world.js';
import {
  ACTION_CAMERA, ACTION_CONFIRM, ACTION_MISSION_1, ACTION_MISSION_2, ACTION_MISSION_3,
  ACTION_MUTE, ACTION_PAUSE, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261127;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function readBestTimes() {
  try {
    return JSON.parse(window.localStorage.getItem(BEST_TIMES_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function saveBestTime(missionId, seconds) {
  try {
    const times = readBestTimes();
    if (times[missionId] === undefined || seconds < times[missionId]) {
      times[missionId] = Math.round(seconds);
      window.localStorage.setItem(BEST_TIMES_KEY, JSON.stringify(times));
    }
    return times;
  } catch {
    return {};
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best, scene.camera, readBestTimes());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audioApi = audio;
  let screen = SCREEN_TITLE;
  let camera = 'chase';
  let best = readBest();
  let bestTimes = readBestTimes();
  let accumulator = 0;
  let last = performance.now();
  // The title screen's backdrop pilot: gentle turns over the home lagoon.
  let titleTurn = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame(missionIndex) {
    world.reset(missionIndex);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audioApi.ensure();
    announce(`Flying ${MISSIONS[missionIndex].name}. Watch your fuel.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (world.state.won) bestTimes = saveBestTime(world.state.mission.id, world.state.elapsed);
    announce(world.state.won ? `Mission complete. Score ${world.state.score}.` : `Flight over. Score ${world.state.score}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audioApi.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CAMERA && (screen === SCREEN_PLAY || screen === SCREEN_TITLE)) {
      camera = camera === 'chase' ? 'cockpit' : 'chase';
      announce(camera === 'cockpit' ? 'Cockpit view.' : 'Chase view.');
    }
    if (actions & ACTION_MISSION_1 && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame(0);
    else if (actions & ACTION_MISSION_2 && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame(1);
    else if (actions & ACTION_MISSION_3 && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame(2);
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame(world.state.missionIndex);
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      titleTurn = Math.sin(world.state.elapsed * 0.08) * 0.5;
      world.step(STEP, { turn: titleTurn, pitch: 0.1, throttle: 0.4 }, true);
      return;
    }
    const events = world.step(STEP, input.stick(), false);
    if (events & EVENT_RING || events & EVENT_LANDING_SCORED) audioApi.chime();
    if (events & EVENT_MISSION_DONE) audioApi.chime();
    if (events & EVENT_OVER) {
      audioApi.thud();
      endGame();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    audioApi.update(STEP, world.plane.throttle, world.plane.speed, world.plane.alt, screen === SCREEN_PLAY);
    renderer.draw(world, screen, best, camera, bestTimes);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Turquoise Island Hopper. Press Space or click to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

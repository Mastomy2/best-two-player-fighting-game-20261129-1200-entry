// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and match over. Player 2 can be a human or the CPU autopilot.
//
// ?seed=N fixes the fight's randomness. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLAST, EVENT_BLOCK, EVENT_HEAVY, EVENT_HIT, EVENT_JUMP, EVENT_KO, EVENT_MATCH_END, EVENT_ROUND_END } from './world.js';
import { ACTION_CONFIRM, ACTION_CPU, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { autopilotPad, autopilotStep, stageShot } from './shots.js';
import { createSound } from './sound.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas);
const sound = createSound();

function runShot(name) {
  const scene = stageShot(name, world, random);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.banner, scene.cpu, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let cpu = false;
  let banner = null;
  let bannerUntil = 0;
  let lastPhase = null;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function showBanner(text, seconds) {
    banner = text;
    bannerUntil = performance.now() + seconds * 1000;
  }

  function startMatch() {
    world.reset();
    lastPhase = null;
    screen = SCREEN_PLAY;
    showBanner('ROUND 1', 1.1);
    announce('Fight! Kira versus Bram. First to two rounds.');
  }

  function handleEvents(events) {
    if (events & EVENT_HIT) sound.hit();
    if (events & EVENT_HEAVY) sound.heavy();
    if (events & EVENT_BLOCK) sound.block();
    if (events & EVENT_BLAST) sound.blast();
    if (events & EVENT_JUMP) sound.jump();
    if (events & EVENT_ROUND_END) {
      const winner = world.state.fighters[world.state.winner];
      showBanner(world.state.banner, 2.4);
      announce(`${winner.def.name} takes round ${world.state.round}.`);
    }
    if (events & EVENT_KO) sound.ko();
    if (events & EVENT_MATCH_END) {
      screen = SCREEN_OVER;
      const winner = world.state.fighters[world.state.matchWinner];
      announce(`${winner.def.name} wins the match.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CPU && screen === SCREEN_TITLE) {
      cpu = !cpu;
      announce(cpu ? 'Player 2 is now the CPU.' : 'Player 2 is now human.');
    }
    if (actions & ACTION_CONFIRM) {
      sound.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startMatch();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function step() {
    const pads = { p1: input.pads.p1, p2: input.pads.p2 };
    if (cpu) {
      // Player 2 is the autopilot; its pad is built fresh each step.
      const auto = autopilotPad(world.state, 1, random, 0.85);
      pads.p2 = auto;
    }
    const take = (pad, move) => input.takeAttack(pad, move);
    const events = world.step(STEP, pads, take);
    handleEvents(events);
    // Banner follows the phase, shown once per phase change so it can expire.
    if (world.state.phase !== lastPhase) {
      lastPhase = world.state.phase;
      if (world.state.phase === 'intro') showBanner(`ROUND ${world.state.round}`, 1.1);
      else if (world.state.phase === 'fight') showBanner('FIGHT!', 0.7);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      // The title backdrop simmers: fighters idle in the arena.
      while (accumulator >= STEP) {
        world.step(STEP, { p1: {}, p2: {} }, () => 0);
        accumulator -= STEP;
      }
      accumulator = 0;
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    if (banner !== null && now > bannerUntil) banner = null;
    const activeBanner = screen === SCREEN_PLAY ? banner : null;
    renderer.draw(world.state, screen, activeBanner, cpu, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Two players, one keyboard. Press Space or click START FIGHT.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

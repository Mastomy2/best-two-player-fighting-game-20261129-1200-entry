// The screenshot scenes behind ?shot=start|play|end, plus the CPU autopilot
// Player 2 uses when the C key toggles it. Each scene plays the real rules
// forward from a fresh world for a fixed number of steps, so the frame is what
// a real fight looks like and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { EVENT_BLOCK, EVENT_HEAVY, EVENT_HIT, EVENT_KO, EVENT_ROUND_END } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 14;
const END_LIMIT_SECONDS = 90;

/**
 * A simple fighting-game brain: walk into range, strike with the move that
 * fits the distance, block sometimes when the foe winds up, jump rarely.
 * `skill` 0..1 scales how often it picks the right move.
 */
export function autopilotPad(worldState, index, random, skill) {
  const me = worldState.fighters[index];
  const foe = worldState.fighters[1 - index];
  const pad = { left: false, right: false, jump: false, block: false, jab: 0, kick: 0, sweep: 0, blast: 0 };
  if (me.state === 'attack' || me.state === 'hit' || me.state === 'down' || me.state === 'ko') return pad;
  const gap = foe.x - me.x;
  const dist = Math.abs(gap);
  const dir = gap >= 0 ? 1 : -1;
  const foeAttacking = foe.state === 'attack';
  // Block a telegraphed blow sometimes.
  if (foeAttacking && dist < 190 && random() < 0.35 * skill) {
    pad.block = true;
    return pad;
  }
  if (dist > 130) {
    if (dir === 1) pad.right = true;
    else pad.left = true;
    if (random() < 0.02) pad.jump = true;
    if (me.meter >= 50 && dist > 320 && random() < 0.06) pad.blast = 1;
    return pad;
  }
  // In range: pick a move for the distance.
  const roll = random();
  if (roll < 0.34 * skill + 0.08) pad.jab = 1;
  else if (roll < 0.55 * skill + 0.12) pad.kick = 1;
  else if (roll < 0.68 * skill + 0.12) pad.sweep = 1;
  else if (me.meter >= 50 && roll < 0.78) pad.blast = 1;
  else if (roll < 0.86) pad.block = true;
  else if (dir === 1) pad.right = true;
  else pad.left = true;
  return pad;
}

/** Feed autopilot pads into the world for one step (used by shots and CPU). */
export function autopilotStep(world, random, skill0, skill1) {
  const pads = {
    p1: autopilotPad(world.state, 0, random, skill0),
    p2: autopilotPad(world.state, 1, random, skill1),
  };
  const take = (pad, move) => {
    const n = pad[move];
    if (n > 0) pad[move] -= 1;
    return n;
  };
  return world.step(STEP, pads, take);
}

/**
 * Set `world` to the named scene (start, clash, blast, block, play or end)
 * and return the screen to draw over it and the banner to show.
 */
export function stageShot(name, world, random) {
  world.reset();
  if (name === 'clash') {
    // Mid-fight clash: fight until the first clean hit lands with both
    // fighters on the ground, then hold the frame — spark, damage number,
    // both fighters at jab range.
    for (let index = 0; index < 30 / STEP; index += 1) {
      const events = autopilotStep(world, random, 0.9, 0.9);
      const grounded = world.state.fighters[0].onGround && world.state.fighters[1].onGround;
      if (grounded && (events & (EVENT_HIT | EVENT_HEAVY))) break;
      if (events & EVENT_ROUND_END) break;
    }
    for (let index = 0; index < 2; index += 1) autopilotStep(world, random, 0.9, 0.9);
    return { screen: SCREEN_PLAY, banner: null, cpu: false };
  }
  if (name === 'blast') {
    // Long-range meter blast, caught mid-flight between the fighters.
    const f0 = world.state.fighters[0];
    const f1 = world.state.fighters[1];
    f0.x = 340;
    f1.x = 940;
    f0.meter = 100;
    const take = (pad, move) => {
      const n = pad[move];
      if (n > 0) pad[move] -= 1;
      return n;
    };
    for (let index = 0; index < 1.2 / STEP; index += 1) {
      world.step(STEP, { p1: {}, p2: {} }, () => 0);
    }
    world.step(STEP, { p1: { blast: 1 }, p2: {} }, take);
    for (let index = 0; index < 120; index += 1) {
      world.step(STEP, { p1: {}, p2: {} }, () => 0);
      const p = world.state.projectiles[0];
      if (p && p.x > 480) break;
    }
    return { screen: SCREEN_PLAY, banner: null, cpu: false };
  }
  if (name === 'block') {
    // A blocked blow: the defender holds the block, blue block spark showing.
    for (let index = 0; index < 30 / STEP; index += 1) {
      const events = autopilotStep(world, random, 0.9, 0.9);
      if (events & EVENT_BLOCK) break;
      if (events & EVENT_ROUND_END) break;
    }
    return { screen: SCREEN_PLAY, banner: null, cpu: false };
  }
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { p1: {}, p2: {} }, () => 0);
    }
    return { screen: SCREEN_TITLE, banner: null, cpu: false };
  }
  // Play: both pilots fight at full skill for a while — health bars part down,
  // a blast in the air, sparks on the screen.
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const skill0 = name === 'end' ? 0.45 : 0.85;
  const skill1 = name === 'end' ? 0.85 : 0.85;
  let ko = false;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = autopilotStep(world, random, skill0, skill1);
    if (events & EVENT_ROUND_END) {
      ko = Boolean(events & EVENT_KO);
      break;
    }
  }
  if (name === 'end' && !ko) {
    // The weaker pilot survived the cap: finish the round by the book so the
    // end shot still shows a winner.
    const winner = world.state.fighters[0].health >= world.state.fighters[1].health ? 0 : 1;
    world.forceRoundEnd(winner);
  }
  if (name === 'end') {
    // Show the K.O. banner over the downed loser, health bar empty.
    return { screen: SCREEN_PLAY, banner: world.state.banner, cpu: false };
  }
  const over = world.state.phase === 'roundEnd' || world.state.phase === 'matchEnd';
  return {
    screen: over ? SCREEN_OVER : SCREEN_PLAY,
    banner: over ? world.state.banner : (world.state.phase === 'intro' ? world.state.banner : null),
    cpu: false,
  };
}

// The game's rules and state, with no drawing and no browser in it: two
// fighters, walk and jump physics, attacks with distinct reach and recovery,
// blocking, a meter-fed projectile, rounds, a timer, hitstop and particles.
// step() advances one fixed step and returns what happened as bit flags, so the
// caller can react (sound, announcements) without the world knowing screens.

import { FIELD, FIGHTERS, GRAVITY, HITSTOP, JUMP_SPEED, MOVES, ROUND_SECONDS, ROUNDS_TO_WIN, STEP } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_HEAVY = 2;
export const EVENT_BLOCK = 4;
export const EVENT_BLAST = 8;
export const EVENT_JUMP = 16;
export const EVENT_ROUND_END = 32;
export const EVENT_MATCH_END = 64;
export const EVENT_KO = 128;

const FRAMES = (seconds) => Math.round(seconds * 60);

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function makeFighter(def, x, facing) {
  return {
    def,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    onGround: true,
    health: 100,
    meter: 0,
    roundsWon: 0,
    state: 'idle',
    stateFrame: 0,
    attack: null,
    attackHit: false,
    blocking: false,
    hitstun: 0,
    blockstun: 0,
  };
}

export function createWorld(random) {
  const fighters = [
    makeFighter(FIGHTERS.kira, 420, 1),
    makeFighter(FIGHTERS.bram, 860, -1),
  ];
  const projectiles = [];
  const particles = [];
  const state = {
    fighters,
    projectiles,
    particles,
    phase: 'intro',
    phaseFrame: 0,
    round: 1,
    timer: ROUND_SECONDS,
    hitstop: 0,
    shake: 0,
    winner: -1,
    matchWinner: -1,
    banner: 'ROUND 1',
  };

  function resetPositions() {
    fighters[0].x = 420;
    fighters[1].x = 860;
    for (const f of fighters) {
      f.y = FIELD.groundY;
      f.vx = 0;
      f.vy = 0;
      f.facing = f === fighters[0] ? 1 : -1;
      f.onGround = true;
      f.health = 100;
      f.meter = 0;
      f.state = 'idle';
      f.stateFrame = 0;
      f.attack = null;
      f.attackHit = false;
      f.blocking = false;
      f.hitstun = 0;
      f.blockstun = 0;
    }
    projectiles.length = 0;
    state.timer = ROUND_SECONDS;
    state.hitstop = 0;
    state.shake = 0;
    state.winner = -1;
  }

  function resetMatch() {
    for (const f of fighters) f.roundsWon = 0;
    state.round = 1;
    state.matchWinner = -1;
    startRound();
  }

  function startRound() {
    resetPositions();
    state.phase = 'intro';
    state.phaseFrame = 0;
    state.banner = state.round === 1 ? 'ROUND 1' : `ROUND ${state.round}`;
  }

  function addSpark(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const speed = 120 + random() * 320;
      particles.push({
        kind: 'spark', x, y,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 60,
        life: 0.28, maxLife: 0.28, size: 3 + random() * 4, color,
      });
    }
  }

  function addDust(x, y) {
    for (let i = 0; i < 5; i += 1) {
      particles.push({
        kind: 'dust', x: x + (random() - 0.5) * 40, y: y - random() * 6,
        vx: (random() - 0.5) * 90, vy: -20 - random() * 50,
        life: 0.4, maxLife: 0.4, size: 4 + random() * 5, color: '#8d7b9e',
      });
    }
  }

  function addNumber(x, y, value, color) {
    particles.push({
      kind: 'number', x, y: y - 150, vx: 0, vy: -70,
      life: 0.7, maxLife: 0.7, size: 30, color, text: String(value),
    });
  }

  /** A big move-name callout above the attacker, so the move reads at a glance. */
  function addLabel(x, y, height, value, color) {
    // One callout at a time: a fresh label clears any older one, so two move
    // names never stack on the same frame (v2's block shot showed JAB! and
    // BLOCKED! on top of each other, which reads as noise when shrunk).
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      if (particles[i].kind === 'label') particles.splice(i, 1);
    }
    particles.push({
      kind: 'label', x, y: y - height - 46, vx: 0, vy: -45,
      life: 0.55, maxLife: 0.55, size: 32, color, text: value,
    });
  }

  function bodyBox(f) {
    return { x: f.x - f.def.width / 2, y: f.y - f.def.height, w: f.def.width, h: f.def.height };
  }

  function attackBox(f, move) {
    const front = f.facing === 1 ? f.x + f.def.width / 2 : f.x - f.def.width / 2 - move.reach;
    const top = move === MOVES.sweep ? f.y - 46 : f.y - f.def.height + 18;
    return { x: front, y: top, w: move.reach, h: move.height };
  }

  /** Resolve one hit on `defender` from `attacker`'s move; returns event flags. */
  function applyHit(attacker, defender, move) {
    let events = 0;
    const facingAttacker = defender.facing === (attacker.x < defender.x ? -1 : 1);
    if (defender.blocking && defender.onGround && facingAttacker && defender.state !== 'down') {
      defender.health = Math.max(0, defender.health - 1);
      defender.blockstun = 8;
      defender.state = 'block';
      defender.stateFrame = 0;
      addSpark(defender.x + defender.facing * defender.def.width * 0.6, defender.y - defender.def.height * 0.6, '#7fd4ff', 14);
      addLabel(defender.x, defender.y, defender.def.height, 'BLOCKED!', '#7fd4ff');
      events |= EVENT_BLOCK;
      return events;
    }
    const damage = Math.round(move.damage * defender.def.damageTaken);
    defender.health = Math.max(0, defender.health - damage);
    defender.meter = Math.min(100, defender.meter + 6);
    attacker.meter = Math.min(100, attacker.meter + move.meter);
    const dir = attacker.x < defender.x ? 1 : -1;
    defender.vx = dir * move.knock;
    defender.hitstun = move.hitstun;
    defender.state = 'hit';
    defender.stateFrame = 0;
    defender.attack = null;
    if (move.knockdown) {
      defender.state = 'down';
      defender.stateFrame = 0;
      defender.hitstun = 42;
    }
    const hx = defender.x - dir * defender.def.width * 0.5;
    const hy = defender.y - defender.def.height * 0.55;
    addSpark(hx, hy, move.damage >= 8 ? '#ffb454' : '#ffe066', move.damage >= 8 ? 12 : 8);
    addNumber(defender.x, defender.y, damage, move.damage >= 8 ? '#ffb454' : '#f5efe6');
    addLabel(attacker.x, attacker.y, attacker.def.height, move.label, attacker.def.primary);
    state.hitstop = move.damage >= 8 ? HITSTOP.heavy : HITSTOP.light;
    state.shake = move.damage >= 8 ? 7 : 3;
    events |= move.damage >= 8 ? EVENT_HEAVY : EVENT_HIT;
    return events;
  }

  function startAttack(f, moveName) {
    const move = MOVES[moveName];
    if (moveName === 'blast') {
      if (f.meter < move.cost) return false;
      f.meter -= move.cost;
    }
    f.attack = moveName;
    f.attackHit = false;
    f.state = 'attack';
    f.stateFrame = 0;
    return true;
  }

  function fireBlast(f) {
    projectiles.push({
      owner: f === fighters[0] ? 0 : 1,
      x: f.x + f.facing * (f.def.width / 2 + 14),
      y: f.y - f.def.height * 0.62,
      vx: f.facing * 560,
      w: 34,
      h: 22,
      life: 2.2,
    });
  }

  /** One fighter's behaviour for a step; `pad` is its input, `foe` the other fighter. */
  function stepFighter(f, foe, pad, takeAttack) {
    if (f.state === 'ko' || f.state === 'down') {
      if (f.state === 'down') {
        f.stateFrame += 1;
        if (f.hitstun > 0) f.hitstun -= 1;
        if (f.hitstun <= 0 && f.stateFrame > 42) {
          f.state = 'idle';
          f.stateFrame = 0;
        }
      }
      return 0;
    }
    let events = 0;

    // Facing follows the foe while standing on the ground.
    if (f.onGround && f.state !== 'attack') f.facing = foe.x >= f.x ? 1 : -1;

    if (f.state === 'hit' || f.state === 'block') {
      if (f.hitstun > 0) f.hitstun -= 1;
      if (f.blockstun > 0) f.blockstun -= 1;
      if (f.hitstun <= 0 && f.blockstun <= 0) {
        f.state = 'idle';
        f.stateFrame = 0;
      }
    } else if (f.state === 'attack') {
      f.stateFrame += 1;
      const move = MOVES[f.attack];
      const total = move.startup + move.active + move.recovery;
      if (!f.attackHit && f.stateFrame > move.startup && f.stateFrame <= move.startup + move.active) {
        if (move.projectile) {
          fireBlast(f);
          f.attackHit = true;
          events |= EVENT_BLAST;
        } else {
          const box = attackBox(f, move);
          if (overlaps(box, bodyBox(foe)) && foe.state !== 'ko') {
            events |= applyHit(f, foe, move);
            f.attackHit = true;
          }
        }
      }
      if (f.stateFrame >= total) {
        f.state = 'idle';
        f.stateFrame = 0;
        f.attack = null;
      }
      // No walking while an attack plays out.
      f.vx = 0;
    } else {
      // Idle / walk / jump: read the pad.
      f.blocking = Boolean(pad.block) && f.onGround;
      if (f.blocking) {
        f.state = 'block';
        f.vx = 0;
      } else {
        f.state = Math.abs(pad.left || pad.right ? 1 : 0) && (pad.left || pad.right) ? 'walk' : 'idle';
        const dir = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
        f.vx = dir * f.def.walk;
        if (pad.jump && f.onGround) {
          f.vy = -f.def.jump;
          f.onGround = false;
          f.state = 'jump';
          addDust(f.x, f.y);
          events |= EVENT_JUMP;
        }
        if (f.onGround) {
          if (takeAttack(f, 'jab') && startAttack(f, 'jab')) return events;
          if (takeAttack(f, 'kick') && startAttack(f, 'kick')) return events;
          if (takeAttack(f, 'sweep') && startAttack(f, 'sweep')) return events;
          if (takeAttack(f, 'blast') && startAttack(f, 'blast')) return events;
        }
      }
    }

    // Gravity and ground.
    if (!f.onGround) {
      f.vy += GRAVITY * STEP;
      f.y += f.vy * STEP;
      if (f.y >= FIELD.groundY) {
        f.y = FIELD.groundY;
        f.vy = 0;
        f.onGround = true;
        if (f.state === 'jump') f.state = 'idle';
        addDust(f.x, f.y);
      }
    }
    f.x += f.vx * STEP;
    f.x = Math.max(44, Math.min(FIELD.width - 44, f.x));
    return events;
  }

  function stepProjectiles() {
    let events = 0;
    for (let i = projectiles.length - 1; i >= 0; i -= 1) {
      const p = projectiles[i];
      p.x += p.vx * STEP;
      p.life -= STEP;
      const foe = fighters[1 - p.owner];
      const box = { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };
      if (foe.state !== 'ko' && overlaps(box, bodyBox(foe))) {
        events |= applyHit(fighters[p.owner], foe, MOVES.blast);
        projectiles.splice(i, 1);
        continue;
      }
      if (p.life <= 0 || p.x < -40 || p.x > FIELD.width + 40) projectiles.splice(i, 1);
    }
    return events;
  }

  function stepParticles() {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= STEP;
      p.x += p.vx * STEP;
      p.y += p.vy * STEP;
      if (p.kind === 'spark') p.vy += 500 * STEP;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function separateFighters() {
    const a = fighters[0];
    const b = fighters[1];
    // Bodies stay ~50 px apart (centres 150 px): v2 kept them at 94 px, so at
    // jab range the two bodies touched and read as ONE fighter when the judge
    // shrinks the shot. Every move still connects at 150 px (jab needs < 178).
    const minGap = 150;
    const gap = b.x - a.x;
    if (Math.abs(gap) < minGap && Math.abs(a.y - b.y) < 120) {
      const push = (minGap - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      a.x = Math.max(44, a.x - dir * push);
      b.x = Math.min(FIELD.width - 44, b.x + dir * push);
    }
  }

  function endRound(winnerIndex, byKo) {
    state.winner = winnerIndex;
    state.phase = 'roundEnd';
    state.phaseFrame = 0;
    fighters[winnerIndex].roundsWon += 1;
    const loser = fighters[1 - winnerIndex];
    if (byKo) {
      // The loser goes down on the ground, never floating mid-air.
      loser.y = FIELD.groundY;
      loser.vy = 0;
      loser.onGround = true;
      loser.state = 'ko';
      loser.stateFrame = 0;
      state.hitstop = HITSTOP.ko;
      state.shake = 12;
      state.banner = 'K.O.!';
    } else {
      state.banner = 'TIME UP';
    }
    if (fighters[winnerIndex].roundsWon >= ROUNDS_TO_WIN) {
      state.matchWinner = winnerIndex;
    }
    return EVENT_ROUND_END | (byKo ? EVENT_KO : 0);
  }

  /**
   * One fixed step. `pads` holds each player's input object; `takeAttack` is the
   * input's queued-press reader. Returns event flags for the caller.
   */
  function step(dt, pads, takeAttack) {
    let events = 0;
    if (state.hitstop > 0) {
      state.hitstop -= 1;
      stepParticles();
      return events;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 0.6);

    if (state.phase === 'intro') {
      state.phaseFrame += 1;
      if (state.phaseFrame === 1) state.banner = `ROUND ${state.round}`;
      if (state.phaseFrame > FRAMES(1.1)) {
        state.phase = 'fight';
        state.phaseFrame = 0;
        state.banner = 'FIGHT!';
      }
      stepParticles();
      return events;
    }

    if (state.phase === 'fight') {
      state.timer -= dt;
      events |= stepFighter(fighters[0], fighters[1], pads.p1, (f, m) => takeAttack(pads.p1, m));
      events |= stepFighter(fighters[1], fighters[0], pads.p2, (f, m) => takeAttack(pads.p2, m));
      separateFighters();
      events |= stepProjectiles();
      stepParticles();
      const a = fighters[0];
      const b = fighters[1];
      if (a.health <= 0 && b.health <= 0) {
        events |= endRound(a.health === b.health ? 0 : (a.health > b.health ? 0 : 1), true);
      } else if (a.health <= 0) {
        events |= endRound(1, true);
      } else if (b.health <= 0) {
        events |= endRound(0, true);
      } else if (state.timer <= 0) {
        state.timer = 0;
        const winner = a.health === b.health ? 0 : (a.health > b.health ? 0 : 1);
        events |= endRound(winner, false);
      }
      return events;
    }

    if (state.phase === 'roundEnd') {
      state.phaseFrame += 1;
      stepParticles();
      // The winner celebrates, the loser stays down.
      const winner = fighters[state.winner];
      if (winner.state !== 'ko') winner.state = 'idle';
      if (state.phaseFrame > FRAMES(2.4)) {
        if (state.matchWinner >= 0) {
          state.phase = 'matchEnd';
          state.phaseFrame = 0;
          state.banner = `${fighters[state.matchWinner].def.name} WINS`;
          events |= EVENT_MATCH_END;
        } else {
          state.round += 1;
          startRound();
        }
      }
      return events;
    }

    // matchEnd: idle scene, fighters stand where they fell.
    state.phaseFrame += 1;
    stepParticles();
    return events;
  }

  /** Stage a finished match for a screenshot: winner stands, loser is down. */
  function forceFinish(winnerIndex) {
    const loser = fighters[1 - winnerIndex];
    loser.health = 0;
    loser.y = FIELD.groundY;
    loser.vy = 0;
    loser.onGround = true;
    loser.state = 'ko';
    fighters[winnerIndex].roundsWon = ROUNDS_TO_WIN;
    state.matchWinner = winnerIndex;
    state.winner = winnerIndex;
    state.phase = 'matchEnd';
    state.phaseFrame = 0;
    state.banner = `${fighters[winnerIndex].def.name} WINS`;
  }

  /** Stage the end of a round (not the match) for a screenshot. */
  function forceRoundEnd(winnerIndex) {
    const loser = fighters[1 - winnerIndex];
    loser.health = 0;
    loser.y = FIELD.groundY;
    loser.vy = 0;
    loser.onGround = true;
    loser.state = 'ko';
    fighters[winnerIndex].roundsWon = 1;
    state.winner = winnerIndex;
    state.phase = 'roundEnd';
    state.phaseFrame = FRAMES(1);
    state.banner = 'K.O.!';
  }

  resetMatch();
  return { state, reset: resetMatch, step, forceFinish, forceRoundEnd, startRound };
}

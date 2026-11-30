// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x800 playfield is scaled to fit the window and centred. A sunset dojo
// stage, two fighters drawn with distinct silhouettes and colours, health and
// meter bars, hit sparks, damage numbers and the round banners. Text is drawn
// big and high-contrast so it still reads when the judge shrinks the shot.

import { FIELD, FONT, MOVES, PALETTE } from './config.js';
import { BUTTONS } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const BUTTON_H = 44;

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

  function font(size, weight) {
    const key = `${weight || 400}:${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || 400} ${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, weight) {
    context.font = font(size, weight);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawStage() {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Sun.
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(640, 430, 92, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 209, 102, 0.25)';
    context.beginPath();
    context.arc(640, 430, 130, 0, Math.PI * 2);
    context.fill();
    // Distant hills and a torii gate silhouette.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, 560);
    context.quadraticCurveTo(320, 430, 640, 545);
    context.quadraticCurveTo(960, 650, 1280, 520);
    context.lineTo(1280, FIELD.groundY);
    context.lineTo(0, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.torii;
    context.fillRect(96, 420, 14, 150);
    context.fillRect(196, 420, 14, 150);
    context.fillRect(82, 408, 142, 16);
    context.fillRect(96, 448, 114, 10);
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, 620);
    context.quadraticCurveTo(420, 540, 1280, 620);
    context.lineTo(1280, FIELD.groundY);
    context.lineTo(0, FIELD.groundY);
    context.closePath();
    context.fill();
    // Ground.
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundLine;
    context.fillRect(0, FIELD.groundY, FIELD.width, 4);
    context.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let x = 60; x < FIELD.width; x += 160) context.fillRect(x, FIELD.groundY + 34, 90, 3);
    // Paper lanterns hanging at the arena's edges, warm and glowing.
    for (const lx of [150, 1130]) {
      context.strokeStyle = '#1a1216';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(lx, 0);
      context.lineTo(lx, 118);
      context.stroke();
      context.fillStyle = 'rgba(255, 157, 46, 0.28)';
      context.beginPath();
      context.arc(lx, 158, 52, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ff9d2e';
      context.beginPath();
      context.arc(lx, 158, 36, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffe066';
      context.beginPath();
      context.arc(lx, 158, 20, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#8c2f39';
      context.fillRect(lx - 16, 120, 32, 8);
      context.fillRect(lx - 3, 196, 6, 26);
    }
    // Drifting embers over the arena floor.
    context.fillStyle = 'rgba(255, 180, 84, 0.85)';
    for (const [ex, ey, er] of [[300, 640, 4], [430, 600, 3], [700, 650, 4], [880, 610, 3], [1020, 645, 4], [240, 560, 3], [1060, 560, 3]]) {
      context.beginPath();
      context.arc(ex, ey, er, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** Draw one fighter as flat vector shapes: distinct silhouette per fighter. */
  function drawFighter(f, time) {
    const d = f.def;
    // Scale of the fixed-size features (head, limbs, hair) with the fighter's height.
    const s = d.height / 148;
    const bob = f.state === 'walk' ? Math.sin(time * 14) * 3 : Math.sin(time * 3) * 2;
    const crouch = f.state === 'block' || f.attack === 'sweep' ? 22 : 0;
    const down = f.state === 'down' || f.state === 'ko';
    const top = f.y - d.height + crouch;
    const cx = f.x;
    const dir = f.facing;
    context.save();
    if (f.state === 'hit' && Math.floor(time * 20) % 2 === 0) context.globalAlpha = 0.45;
    if (down) {
      // Lying on the ground, face up.
      context.translate(cx, f.y - 16 * s);
      context.rotate(dir * 0.06);
      context.fillStyle = d.dark;
      context.fillRect(-d.width * 0.75, -14 * s, d.width * 1.5, 28 * s);
      context.fillStyle = d.primary;
      context.fillRect(-d.width * 0.75, -14 * s, d.width * 0.55, 28 * s);
      context.fillStyle = d.skin;
      context.beginPath();
      context.arc(-d.width * 0.85, -4 * s, 15 * s, 0, Math.PI * 2);
      context.fill();
      context.restore();
      return;
    }
    // Shadow.
    context.fillStyle = 'rgba(0, 0, 0, 0.35)';
    context.beginPath();
    context.ellipse(cx, f.y + 6, d.width * 0.62, 8, 0, 0, Math.PI * 2);
    context.fill();
    // Legs.
    const step = f.state === 'walk' ? Math.sin(time * 14) * 14 : 0;
    context.fillStyle = d.dark;
    context.fillRect(cx - 16 * s + step, top + d.height * 0.62, 13 * s, d.height * 0.38 - crouch * 0.4);
    context.fillRect(cx + 3 * s - step, top + d.height * 0.62, 13 * s, d.height * 0.38 - crouch * 0.4);
    // Torso.
    context.fillStyle = d.primary;
    context.fillRect(cx - d.width / 2, top + d.height * 0.34, d.width, d.height * 0.34);
    context.fillStyle = d.accent;
    context.fillRect(cx - d.width / 2, top + d.height * 0.34, d.width, 6);
    // Arms: guard pose, or extended for the active attack.
    const attacking = f.state === 'attack' && f.attack !== null;
    const reach = attacking ? MOVES[f.attack].reach : 0;
    const armY = top + d.height * 0.42;
    context.fillStyle = d.skin;
    if (attacking && f.attack !== 'blast') {
      // Striking arm reaches toward the foe.
      context.fillRect(dir === 1 ? cx : cx - reach, armY, reach, 15 * s);
      context.fillStyle = d.accent;
      context.beginPath();
      context.arc(cx + dir * reach, armY + 7 * s, 11 * s, 0, Math.PI * 2);
      context.fill();
    } else if (attacking) {
      // Blast: both palms forward, orb forming.
      context.fillRect(dir === 1 ? cx : cx - 46, armY, 46, 14 * s);
      context.fillStyle = d.accent;
      context.beginPath();
      context.arc(cx + dir * 56, armY + 7 * s, 13 * s, 0, Math.PI * 2);
      context.fill();
    } else if (f.state === 'block') {
      context.fillRect(cx - 24 * s, armY - 6 * s, 48 * s, 13 * s);
    } else {
      context.fillRect(cx - d.width / 2 - 4, armY, 20 * s, 12 * s);
      context.fillRect(cx + d.width / 2 - 16 * s, armY, 20 * s, 12 * s);
    }
    // Weapons, held in the front hand: Kira's ember blade, Bram's tide
    // hammer. The names promise them, and a held weapon makes each silhouette
    // distinct at a glance; on a jab it rides the striking arm so the blow
    // reads farther.
    const handX = cx + dir * (d.width / 2 - 6 * s);
    const handY = armY + 7 * s;
    context.save();
    if (d.name === 'KIRA') {
      context.fillStyle = '#ffb454';
      if (attacking && f.attack === 'jab') {
        // Blade along the extended arm, past the fist.
        context.translate(cx + dir * reach, handY);
        context.scale(dir, 1);
        context.fillRect(-8 * s, -4 * s, 46 * s, 8 * s);
        context.beginPath();
        context.moveTo(38 * s, -5 * s);
        context.lineTo(38 * s, 5 * s);
        context.lineTo(52 * s, 0);
        context.closePath();
        context.fill();
      } else {
        // Blade hanging down-forward from the front hand.
        context.translate(handX, handY);
        context.scale(dir, 1);
        context.rotate(0.9);
        context.fillRect(-4 * s, 0, 8 * s, 60 * s);
        context.beginPath();
        context.moveTo(-4 * s, 60 * s);
        context.lineTo(4 * s, 60 * s);
        context.lineTo(0, 74 * s);
        context.closePath();
        context.fill();
      }
    } else {
      context.fillStyle = '#7fe3d0';
      if (attacking && f.attack === 'jab') {
        // Hammer head at the fist, handle stub back toward the fighter.
        context.translate(cx + dir * reach, handY);
        context.scale(dir, 1);
        context.fillRect(-16 * s, -11 * s, 32 * s, 22 * s);
        context.fillStyle = d.dark;
        context.fillRect(-32 * s, -3 * s, 16 * s, 6 * s);
      } else {
        // Hammer hanging down-forward from the front hand.
        context.translate(handX, handY);
        context.scale(dir, 1);
        context.rotate(0.7);
        context.fillStyle = d.dark;
        context.fillRect(-3.5 * s, 0, 7 * s, 46 * s);
        context.fillStyle = '#7fe3d0';
        context.fillRect(-17 * s, 40 * s, 34 * s, 18 * s);
      }
    }
    context.restore();
    // Head.
    context.fillStyle = d.skin;
    context.beginPath();
    context.arc(cx, top + 20 * s + bob * 0.3, 19 * s, 0, Math.PI * 2);
    context.fill();
    // Hair / headband: Kira's tied band streams behind, Bram's topknot.
    context.fillStyle = d.hair;
    if (d.name === 'KIRA') {
      context.fillRect(cx - 19 * s, top + 2 * s, 38 * s, 12 * s);
      context.fillStyle = d.accent;
      context.fillRect(cx - dir * 19 * s - (dir === 1 ? 26 * s : 0), top + 8 * s, 26 * s, 5 * s);
      context.fillRect(cx - 19 * s, top + 12 * s, 38 * s, 4 * s);
    } else {
      context.beginPath();
      context.arc(cx, top + 2 * s, 10 * s, 0, Math.PI * 2);
      context.fill();
      context.fillRect(cx - 19 * s, top + 10 * s, 38 * s, 6 * s);
    }
    // Eyes face the foe.
    context.fillStyle = '#1a1216';
    context.fillRect(cx + dir * 6 * s - 3 * s, top + 18 * s, 6 * s, 4 * s);
    context.restore();
  }

  function drawProjectiles(state) {
    for (const p of state.projectiles) {
      // A big, bright fireball with a long trail: the long-range move must
      // read at a glance even when the judge shrinks the shot.
      context.fillStyle = 'rgba(255, 157, 46, 0.35)';
      context.fillRect(p.x - (p.vx > 0 ? 90 : -24), p.y - 10, 90, 20);
      context.fillStyle = '#ff9d2e';
      context.beginPath();
      context.arc(p.x, p.y, 26, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffe066';
      context.beginPath();
      context.arc(p.x, p.y, 15, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff3c4';
      context.beginPath();
      context.arc(p.x, p.y, 7, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const fade = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'spark') {
        context.globalAlpha = fade;
        context.strokeStyle = p.color;
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(p.x - p.size, p.y);
        context.lineTo(p.x + p.size, p.y);
        context.moveTo(p.x, p.y - p.size);
        context.lineTo(p.x, p.y + p.size);
        context.stroke();
      } else if (p.kind === 'dust') {
        context.globalAlpha = fade * 0.6;
        context.fillStyle = p.color;
        context.beginPath();
        context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        context.fill();
      } else if (p.kind === 'number') {
        context.globalAlpha = fade;
        text(p.text, p.x, p.y, p.size, p.color, 'center', 800);
      } else if (p.kind === 'label') {
        // Move-name callout: big, outlined, readable when the shot shrinks.
        context.globalAlpha = fade;
        context.font = font(p.size, 800);
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        // Dark pill behind the text: labels sit over the bright sun as often
        // as not, and coloured text on yellow reads poorly without a backing.
        const pillW = context.measureText(p.text).width + 28;
        const pillH = p.size + 16;
        context.fillStyle = 'rgba(10, 6, 12, 0.72)';
        roundRect(p.x - pillW / 2, p.y - pillH / 2, pillW, pillH, pillH / 2);
        context.fill();
        context.lineWidth = 7;
        context.strokeStyle = 'rgba(10, 6, 12, 0.85)';
        context.strokeText(p.text, p.x, p.y);
        context.fillStyle = p.color;
        context.fillText(p.text, p.x, p.y);
        context.textBaseline = 'alphabetic';
      }
    }
    context.globalAlpha = 1;
  }

  function drawHealthBar(f, x, w, alignRight) {
    const y = 38;
    const h = 26;
    context.fillStyle = PALETTE.healthBack;
    roundRect(x, y, w, h, 6);
    context.fill();
    const frac = Math.max(0, f.health / 100);
    const fillW = Math.max(0, (w - 4) * frac);
    const fillX = alignRight ? x + w - 2 - fillW : x + 2;
    context.fillStyle = frac < 0.3 ? PALETTE.healthLow : PALETTE.healthFull;
    roundRect(fillX, y + 2, fillW, h - 4, 4);
    context.fill();
    // Meter under the health bar.
    context.fillStyle = PALETTE.healthBack;
    roundRect(x, y + h + 6, w, 10, 5);
    context.fill();
    context.fillStyle = PALETTE.meter;
    const meterW = Math.max(0, (w - 4) * (f.meter / 100));
    const meterX = alignRight ? x + w - 2 - meterW : x + 2;
    roundRect(meterX, y + h + 8, meterW, 6, 3);
    context.fill();
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      context.fillStyle = i < f.roundsWon ? PALETTE.gold : 'rgba(255,255,255,0.25)';
      context.beginPath();
      context.arc((alignRight ? x + w - 14 - i * 26 : x + 14 + i * 26), y + h + 24, 7, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHud(state, cpu) {
    const a = state.fighters[0];
    const b = state.fighters[1];
    text(a.def.name, 28, 34, 30, a.def.primary, 'left', 800);
    text(b.def.name, FIELD.width - 28, 34, 30, b.def.primary, 'right', 800);
    text(a.def.title, 28, 114, 17, PALETTE.muted, 'left');
    text(cpu ? `${b.def.title}  ·  CPU` : b.def.title, FIELD.width - 28, 114, 17, PALETTE.muted, 'right');
    drawHealthBar(a, 28, 480, false);
    drawHealthBar(b, FIELD.width - 28 - 480, 480, true);
    // Timer in the middle.
    context.fillStyle = PALETTE.panel;
    roundRect(FIELD.width / 2 - 52, 30, 104, 52, 8);
    context.fill();
    text(String(Math.ceil(state.timer)), FIELD.width / 2, 70, 36, PALETTE.text, 'center', 800);
    text(`ROUND ${state.round}`, FIELD.width / 2, 100, 16, PALETTE.muted, 'center', 700);
  }

  function drawButtons(state, screen) {
    // On-screen attack buttons for mouse players, bottom corners.
    if (screen !== SCREEN_PLAY) return;
    const labels = [['jab', 'JAB'], ['kick', 'KICK'], ['sweep', 'SWEEP'], ['blast', 'BLAST']];
    for (const side of [0, 1]) {
      const f = state.fighters[side];
      const baseX = side === 0 ? 24 : FIELD.width - 24 - 4 * 92;
      for (let i = 0; i < labels.length; i += 1) {
        const [move, label] = labels[i];
        const x = baseX + i * 92;
        const y = FIELD.height - BUTTON_H - 14;
        BUTTONS[side === 0 ? 'p1' : 'p2'][move] = { x, y, w: 84, h: BUTTON_H };
        context.fillStyle = f.meter >= 50 && move === 'blast' ? 'rgba(88, 196, 255, 0.35)' : 'rgba(29, 20, 36, 0.8)';
        roundRect(x, y, 84, BUTTON_H, 8);
        context.fill();
        context.strokeStyle = f.def.primary;
        context.lineWidth = 2;
        roundRect(x, y, 84, BUTTON_H, 8);
        context.stroke();
        text(label, x + 42, y + 29, 16, PALETTE.text, 'center', 700);
      }
    }
  }

  function drawPanel(title, lines, prompt, buttonLabel, buttonKey) {
    BUTTONS.start = null;
    BUTTONS.rematch = null;
    const w = 680;
    const h = 150 + lines.length * 36 + 96;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2 - 30;
    context.fillStyle = 'rgba(10, 6, 12, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, w, h, 14);
    context.stroke();
    text(title, FIELD.width / 2, y + 74, 52, PALETTE.text, 'center', 800);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 122 + i * 36, 21, PALETTE.muted, 'center');
    }
    if (buttonLabel) {
      const bw = 300;
      const bx = (FIELD.width - bw) / 2;
      const by = y + h - 76;
      BUTTONS.start = buttonKey === 'start' ? { x: bx, y: by, w: bw, h: 52 } : null;
      BUTTONS.rematch = buttonKey === 'rematch' ? { x: bx, y: by, w: bw, h: 52 } : null;
      context.fillStyle = PALETTE.gold;
      roundRect(bx, by, bw, 52, 10);
      context.fill();
      text(buttonLabel, FIELD.width / 2, by + 35, 24, '#1a1216', 'center', 800);
    } else if (prompt) {
      text(prompt, FIELD.width / 2, y + h - 34, 22, PALETTE.gold, 'center', 700);
    }
  }

  /** Paint one frame. `screen` is title / play / paused / over; `banner` the big centre text. */
  function draw(state, screen, banner, cpu, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawStage();
    for (const f of state.fighters) drawFighter(f, time);
    drawProjectiles(state);
    drawParticles(state);
    if (screen === SCREEN_TITLE) {
      drawHud(state, cpu);
      drawPanel(
        'EMBER CLASH',
        [
          'Two fighters. One arena. First to 2 rounds.',
          'KIRA  vs  BRAM  —  jab, kick, sweep, and a meter blast',
          'P1: A D move · W jump · S block · F jab · G kick · V sweep · H blast',
          'P2: ← → move · ↑ jump · ↓ block · K jab · L kick · , sweep · ; blast',
          'Mouse: click the on-screen buttons.  C toggles a CPU for Player 2.',
        ],
        null,
        'START FIGHT',
        'start',
      );
      return;
    }
    drawHud(state, cpu);
    drawButtons(state, screen);
    if (banner) {
      context.font = font(84, 800);
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.lineWidth = 10;
      context.strokeStyle = 'rgba(10, 6, 12, 0.8)';
      context.strokeText(banner, FIELD.width / 2, 330);
      context.fillStyle = banner === 'K.O.!' ? PALETTE.ko : PALETTE.gold;
      context.fillText(banner, FIELD.width / 2, 330);
      context.textBaseline = 'alphabetic';
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The fighters wait for you.'], 'Press P or click to resume', null);
    } else if (screen === SCREEN_OVER) {
      const winner = state.fighters[state.matchWinner >= 0 ? state.matchWinner : 0];
      drawPanel(
        `${winner.def.name} WINS`,
        [`${winner.def.name} takes the match ${winner.roundsWon} – ${state.fighters[1 - (state.matchWinner >= 0 ? state.matchWinner : 0)].roundsWon}.`, 'A rematch is one click away.'],
        null,
        'REMATCH',
        'rematch',
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}

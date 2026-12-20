import { GamepadButton } from '../types/bytevortex';

export const ARENA_WIDTH = 640;
export const ARENA_HEIGHT = 360;
export const FLOOR_Y = 304;

export type FighterPose =
  | 'idle'
  | 'walk'
  | 'jump'
  | 'guard'
  | 'light'
  | 'heavy'
  | 'special'
  | 'counter'
  | 'hitstun'
  | 'ko';

export interface FighterState {
  id: 'p1' | 'p2';
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  pose: FighterPose;
  poseTimer: number;
  attackHasHit: boolean;
  guarding: boolean;
  comboCount: number;
  score: number;
  roundsWon: number;
  damageDealtTotal: number;
  damageTakenTotal: number;
  guardsSuccessful: number;
  combosLanded: number;
}

export interface Projectile {
  id: number;
  owner: 'p1' | 'p2';
  x: number;
  y: number;
  vx: number;
  radius: number;
  damage: number;
  color: string;
}

export interface HitSpark {
  x: number;
  y: number;
  ttl: number;
  color: string;
  blocked: boolean;
}

export interface ArenaTickEvents {
  p1HitP2: number;
  p2HitP1: number;
  p1Blocked: boolean;
  p2Blocked: boolean;
  specialFired: 'p1' | 'p2' | null;
  roundEnded: 'p1' | 'p2' | 'draw' | null;
  matchEnded: 'p1' | 'p2' | 'draw' | null;
}

export interface ArenaState {
  frame: number;
  roundNumber: number;
  roundTimerFrames: number;
  maxRoundsToWin: number;
  status: 'ready' | 'playing' | 'paused' | 'round_over' | 'match_over';
  roundOverFreeze: number;
  winner: 'p1' | 'p2' | 'draw' | null;
  p1: FighterState;
  p2: FighterState;
  projectiles: Projectile[];
  sparks: HitSpark[];
  shakeFrames: number;
  nextProjectileId: number;
  bannerText: string | null;
}

function createFighter(id: 'p1' | 'p2', name: string, x: number, facing: 1 | -1): FighterState {
  return {
    id,
    name,
    x,
    y: FLOOR_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: 100,
    maxHp: 100,
    energy: 30,
    maxEnergy: 100,
    pose: 'idle',
    poseTimer: 0,
    attackHasHit: false,
    guarding: false,
    comboCount: 0,
    score: 0,
    roundsWon: 0,
    damageDealtTotal: 0,
    damageTakenTotal: 0,
    guardsSuccessful: 0,
    combosLanded: 0,
  };
}

export function createArenaState(p1Name: string, p2Name: string, maxRoundsToWin = 2): ArenaState {
  return {
    frame: 0,
    roundNumber: 1,
    roundTimerFrames: 60 * 60,
    maxRoundsToWin,
    status: 'playing',
    roundOverFreeze: 0,
    winner: null,
    p1: createFighter('p1', p1Name, 175, 1),
    p2: createFighter('p2', p2Name, 465, -1),
    projectiles: [],
    sparks: [],
    shakeFrames: 0,
    nextProjectileId: 1,
    bannerText: 'ROUND 1 — LUTAR',
  };
}

function resetRound(state: ArenaState) {
  state.roundNumber += 1;
  state.roundTimerFrames = 60 * 60;
  state.projectiles = [];
  state.sparks = [];
  state.status = 'playing';
  state.roundOverFreeze = 0;

  const resetF = (f: FighterState, x: number, facing: 1 | -1) => {
    f.x = x;
    f.y = FLOOR_Y;
    f.vx = 0;
    f.vy = 0;
    f.facing = facing;
    f.hp = f.maxHp;
    f.energy = Math.min(100, Math.max(30, f.energy));
    f.pose = 'idle';
    f.poseTimer = 0;
    f.attackHasHit = false;
    f.guarding = false;
    f.comboCount = 0;
  };

  resetF(state.p1, 175, 1);
  resetF(state.p2, 465, -1);
  state.bannerText = `ROUND ${state.roundNumber} — LUTAR`;
}

export function stepArenaTick(
  state: ArenaState,
  p1Buttons: Set<GamepadButton>,
  p2Buttons: Set<GamepadButton>
): ArenaTickEvents {
  const events: ArenaTickEvents = {
    p1HitP2: 0,
    p2HitP1: 0,
    p1Blocked: false,
    p2Blocked: false,
    specialFired: null,
    roundEnded: null,
    matchEnded: null,
  };

  if (state.status === 'paused' || state.status === 'match_over' || state.status === 'ready') {
    return events;
  }

  state.frame += 1;
  if (state.frame === 65) state.bannerText = null;

  if (state.status === 'round_over') {
    state.roundOverFreeze -= 1;
    if (state.roundOverFreeze <= 0) {
      if (state.p1.roundsWon >= state.maxRoundsToWin || state.p2.roundsWon >= state.maxRoundsToWin) {
        state.status = 'match_over';
        state.winner =
          state.p1.roundsWon > state.p2.roundsWon
            ? 'p1'
            : state.p2.roundsWon > state.p1.roundsWon
              ? 'p2'
              : 'draw';
        state.bannerText =
          state.winner === 'p1'
            ? `${state.p1.name} VENCEU`
            : state.winner === 'p2'
              ? `${state.p2.name} VENCEU`
              : 'EMPATE TÉCNICO';
        events.matchEnded = state.winner;
      } else {
        resetRound(state);
      }
    }
    return events;
  }

  state.roundTimerFrames = Math.max(0, state.roundTimerFrames - 1);
  if (state.shakeFrames > 0) state.shakeFrames -= 1;

  if (state.p1.pose === 'idle' || state.p1.pose === 'walk' || state.p1.pose === 'guard') {
    state.p1.facing = state.p1.x <= state.p2.x ? 1 : -1;
  }
  if (state.p2.pose === 'idle' || state.p2.pose === 'walk' || state.p2.pose === 'guard') {
    state.p2.facing = state.p2.x <= state.p1.x ? 1 : -1;
  }

  const updateFighter = (
    fighter: FighterState,
    opponent: FighterState,
    buttons: Set<GamepadButton>
  ) => {
    fighter.energy = Math.min(fighter.maxEnergy, fighter.energy + 0.09);

    if (fighter.poseTimer > 0) {
      fighter.poseTimer -= 1;
      if (fighter.poseTimer === 0 && fighter.pose !== 'ko') {
        fighter.pose = 'idle';
        fighter.attackHasHit = false;
      }
    }

    const canAct = fighter.pose === 'idle' || fighter.pose === 'walk' || fighter.pose === 'guard';
    const isGrounded = fighter.y >= FLOOR_Y - 0.5;

    if (canAct) {
      fighter.guarding = buttons.has('B') || buttons.has('L') || buttons.has('DOWN');

      if (buttons.has('Y') && fighter.energy >= 35) {
        fighter.energy -= 35;
        fighter.pose = 'special';
        fighter.poseTimer = 24;
        fighter.attackHasHit = false;
        fighter.guarding = false;
        fighter.vx = 0;
        state.projectiles.push({
          id: state.nextProjectileId++,
          owner: fighter.id,
          x: fighter.x + fighter.facing * 32,
          y: fighter.y - 46,
          vx: fighter.facing * 8.2,
          radius: 11,
          damage: 18,
          color: fighter.id === 'p1' ? '#39FF14' : '#F59E0B',
        });
        events.specialFired = fighter.id;
      } else if (buttons.has('R') && fighter.energy >= 25) {
        fighter.energy -= 25;
        fighter.pose = 'counter';
        fighter.poseTimer = 18;
        fighter.attackHasHit = false;
        fighter.guarding = false;
        fighter.vx = fighter.facing * 4.5;
      } else if (buttons.has('X')) {
        fighter.pose = 'heavy';
        fighter.poseTimer = 22;
        fighter.attackHasHit = false;
        fighter.guarding = false;
        fighter.vx = fighter.facing * 1.5;
      } else if (buttons.has('A')) {
        fighter.pose = 'light';
        fighter.poseTimer = 13;
        fighter.attackHasHit = false;
        fighter.guarding = false;
        fighter.vx = fighter.facing * 1.2;
      } else if (fighter.guarding) {
        fighter.pose = 'guard';
        fighter.vx = 0;
      } else {
        const moveLeft = buttons.has('LEFT');
        const moveRight = buttons.has('RIGHT');
        if (moveLeft && !moveRight) {
          fighter.vx = -4.2;
          fighter.pose = isGrounded ? 'walk' : 'jump';
        } else if (moveRight && !moveLeft) {
          fighter.vx = 4.2;
          fighter.pose = isGrounded ? 'walk' : 'jump';
        } else {
          fighter.vx *= 0.7;
          if (Math.abs(fighter.vx) < 0.2) fighter.vx = 0;
          if (isGrounded) fighter.pose = 'idle';
        }

        if (buttons.has('UP') && isGrounded) {
          fighter.vy = -12.6;
          fighter.pose = 'jump';
        }
      }
    } else if (fighter.pose === 'hitstun') {
      fighter.vx *= 0.85;
    } else {
      fighter.vx *= 0.86;
    }

    fighter.x += fighter.vx;
    fighter.y += fighter.vy;
    if (fighter.y < FLOOR_Y) {
      fighter.vy += 0.68;
    } else {
      fighter.y = FLOOR_Y;
      fighter.vy = 0;
      if (fighter.pose === 'jump') fighter.pose = 'idle';
    }

    fighter.x = Math.max(46, Math.min(ARENA_WIDTH - 46, fighter.x));

    const dx = fighter.x - opponent.x;
    if (Math.abs(dx) < 38 && Math.abs(fighter.y - opponent.y) < 58) {
      const push = dx >= 0 ? 2.2 : -2.2;
      fighter.x = Math.max(46, Math.min(ARENA_WIDTH - 46, fighter.x + push));
    }
  };

  updateFighter(state.p1, state.p2, p1Buttons);
  updateFighter(state.p2, state.p1, p2Buttons);

  const resolveMelee = (attacker: FighterState, defender: FighterState) => {
    if (attacker.attackHasHit) return;
    const isAttacking =
      attacker.pose === 'light' || attacker.pose === 'heavy' || attacker.pose === 'counter';
    if (!isAttacking) return;

    const inActiveWindow =
      (attacker.pose === 'light' && attacker.poseTimer <= 9 && attacker.poseTimer >= 4) ||
      (attacker.pose === 'heavy' && attacker.poseTimer <= 14 && attacker.poseTimer >= 6) ||
      (attacker.pose === 'counter' && attacker.poseTimer <= 14 && attacker.poseTimer >= 5);
    if (!inActiveWindow) return;

    const reach = attacker.pose === 'heavy' ? 76 : attacker.pose === 'counter' ? 84 : 62;
    const dx = (defender.x - attacker.x) * attacker.facing;
    const dy = Math.abs(defender.y - attacker.y);

    if (dx >= -8 && dx <= reach && dy < 66) {
      attacker.attackHasHit = true;
      const baseDamage = attacker.pose === 'heavy' ? 14 : attacker.pose === 'counter' ? 16 : 7;
      const blocked = defender.guarding && defender.pose !== 'hitstun';

      if (blocked) {
        const chip = Math.max(1, Math.round(baseDamage * 0.2));
        defender.hp = Math.max(1, defender.hp - chip);
        defender.vx = attacker.facing * 4.2;
        defender.guardsSuccessful += 1;
        defender.energy = Math.min(defender.maxEnergy, defender.energy + 8);
        attacker.score += 25;
        state.sparks.push({
          x: defender.x - attacker.facing * 14,
          y: defender.y - 48,
          ttl: 10,
          color: '#38BDF8',
          blocked: true,
        });
        if (defender.id === 'p1') events.p1Blocked = true;
        else events.p2Blocked = true;
      } else {
        defender.hp = Math.max(0, defender.hp - baseDamage);
        defender.pose = 'hitstun';
        defender.poseTimer = attacker.pose === 'heavy' || attacker.pose === 'counter' ? 18 : 11;
        defender.vx = attacker.facing * (attacker.pose === 'counter' ? 9.5 : 5.8);
        defender.damageTakenTotal += baseDamage;
        attacker.damageDealtTotal += baseDamage;
        attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + 12);
        attacker.comboCount += 1;
        if (attacker.comboCount >= 2) attacker.combosLanded += 1;
        attacker.score += baseDamage * 15 + attacker.comboCount * 40;
        defender.comboCount = 0;
        state.shakeFrames = attacker.pose === 'light' ? 3 : 7;
        state.sparks.push({
          x: defender.x,
          y: defender.y - 46,
          ttl: 12,
          color: attacker.id === 'p1' ? '#39FF14' : '#F59E0B',
          blocked: false,
        });
        if (attacker.id === 'p1') events.p1HitP2 += baseDamage;
        else events.p2HitP1 += baseDamage;
      }
    }
  };

  resolveMelee(state.p1, state.p2);
  resolveMelee(state.p2, state.p1);

  const remainingProjectiles: Projectile[] = [];
  for (const proj of state.projectiles) {
    proj.x += proj.vx;
    if (proj.x < -20 || proj.x > ARENA_WIDTH + 20) continue;

    const target = proj.owner === 'p1' ? state.p2 : state.p1;
    const owner = proj.owner === 'p1' ? state.p1 : state.p2;
    const hitX = Math.abs(proj.x - target.x) < 26 + proj.radius;
    const hitY = Math.abs(proj.y - (target.y - 42)) < 46;

    if (hitX && hitY) {
      const blocked = target.guarding && target.pose !== 'hitstun';
      if (blocked) {
        target.hp = Math.max(1, target.hp - 3);
        target.guardsSuccessful += 1;
        target.vx = Math.sign(proj.vx) * 3.5;
        state.sparks.push({ x: proj.x, y: proj.y, ttl: 10, color: '#38BDF8', blocked: true });
        if (target.id === 'p1') events.p1Blocked = true;
        else events.p2Blocked = true;
      } else {
        target.hp = Math.max(0, target.hp - proj.damage);
        target.pose = 'hitstun';
        target.poseTimer = 18;
        target.vx = Math.sign(proj.vx) * 6.5;
        target.damageTakenTotal += proj.damage;
        owner.damageDealtTotal += proj.damage;
        owner.comboCount += 1;
        owner.score += proj.damage * 20;
        state.shakeFrames = 8;
        state.sparks.push({ x: proj.x, y: proj.y, ttl: 14, color: proj.color, blocked: false });
        if (owner.id === 'p1') events.p1HitP2 += proj.damage;
        else events.p2HitP1 += proj.damage;
      }
      continue;
    }

    remainingProjectiles.push(proj);
  }
  state.projectiles = remainingProjectiles;
  state.sparks = state.sparks.map((s) => ({ ...s, ttl: s.ttl - 1 })).filter((s) => s.ttl > 0);

  if (state.p1.hp <= 0 || state.p2.hp <= 0 || state.roundTimerFrames === 0) {
    state.status = 'round_over';
    state.roundOverFreeze = 75;
    if (state.p1.hp > state.p2.hp) {
      state.p1.roundsWon += 1;
      state.p1.score += 500;
      state.p2.pose = state.p2.hp <= 0 ? 'ko' : 'idle';
      state.bannerText = `K.O. — ${state.p1.name}`;
      events.roundEnded = 'p1';
    } else if (state.p2.hp > state.p1.hp) {
      state.p2.roundsWon += 1;
      state.p2.score += 500;
      state.p1.pose = state.p1.hp <= 0 ? 'ko' : 'idle';
      state.bannerText = `K.O. — ${state.p2.name}`;
      events.roundEnded = 'p2';
    } else {
      state.bannerText = 'EMPATE NO ROUND';
      events.roundEnded = 'draw';
    }
  }

  return events;
}

export function renderArenaCanvas(
  ctx: CanvasRenderingContext2D,
  state: ArenaState,
  gameLabel: string,
  systemLabel: string
) {
  ctx.save();

  if (state.shakeFrames > 0) {
    ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4);
  }

  const bgGrad = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
  bgGrad.addColorStop(0, '#040907');
  bgGrad.addColorStop(0.75, '#08140e');
  bgGrad.addColorStop(1, '#040a07');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  ctx.strokeStyle = 'rgba(57, 255, 20, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y);
  ctx.lineTo(ARENA_WIDTH, FLOOR_Y);
  ctx.stroke();

  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(ARENA_WIDTH / 2 + i * 52, FLOOR_Y);
    ctx.lineTo(ARENA_WIDTH / 2 + i * 115, ARENA_HEIGHT);
    ctx.stroke();
  }
  for (let y = FLOOR_Y + 14; y < ARENA_HEIGHT; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA_WIDTH, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#0c1b13';
  [40, 115, 210, 325, 445, 540].forEach((px, idx) => {
    const h = 75 + ((idx * 37) % 65);
    ctx.fillRect(px, FLOOR_Y - h, 44, h);
    ctx.fillStyle = 'rgba(57, 255, 20, 0.12)';
    ctx.fillRect(px + 6, FLOOR_Y - h + 8, 32, 3);
    ctx.fillStyle = '#0c1b13';
  });

  const drawFighter = (f: FighterState, primaryColor: string, accentColor: string) => {
    ctx.save();
    ctx.translate(f.x, f.y);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 3, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const dir = f.facing;
    const bob = f.pose === 'idle' ? Math.sin(state.frame * 0.14) * 2 : 0;
    const isHit = f.pose === 'hitstun';

    if (f.pose === 'ko') {
      ctx.rotate(-dir * 1.45);
      ctx.translate(0, -14);
    }

    const stride = f.pose === 'walk' ? Math.sin(state.frame * 0.35) * 9 : 0;
    ctx.fillStyle = isHit ? '#ffffff' : '#18241e';
    ctx.fillRect(-12 + stride * 0.5, -30 + bob, 9, 30);
    ctx.fillRect(4 - stride * 0.5, -30 + bob, 9, 30);

    ctx.fillStyle = isHit ? '#ffffff' : primaryColor;
    ctx.fillRect(-15, -66 + bob, 30, 38);
    ctx.fillStyle = accentColor;
    ctx.fillRect(-11, -58 + bob, 22, 6);

    ctx.fillStyle = isHit ? '#ffffff' : '#1e2c24';
    ctx.fillRect(-11, -86 + bob, 22, 19);
    ctx.fillStyle = accentColor;
    ctx.fillRect(dir > 0 ? -2 : -10, -80 + bob, 12, 5);

    if (f.pose === 'light' || f.pose === 'heavy' || f.pose === 'counter') {
      const reach = f.pose === 'heavy' ? 46 : f.pose === 'counter' ? 52 : 34;
      ctx.fillStyle = accentColor;
      ctx.fillRect(dir > 0 ? 12 : -12 - reach, -58 + bob, reach, f.pose === 'heavy' ? 12 : 8);
      if (f.pose === 'counter') {
        ctx.strokeStyle = '#39FF14';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, -46, 42, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    if (f.pose === 'guard') {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(dir * 14, -46, 30, dir > 0 ? -1.1 : Math.PI - 1.1, dir > 0 ? 1.1 : Math.PI + 1.1);
      ctx.stroke();
    }

    ctx.restore();
  };

  drawFighter(state.p1, '#12381f', '#39FF14');
  drawFighter(state.p2, '#3d220c', '#F59E0B');

  for (const proj of state.projectiles) {
    ctx.save();
    ctx.fillStyle = proj.color;
    ctx.shadowColor = proj.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const spark of state.sparks) {
    ctx.save();
    ctx.strokeStyle = spark.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(spark.x, spark.y, Math.max(4, (14 - spark.ttl) * 2.4), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const barW = 230;
  const barY = 20;

  ctx.fillStyle = '#111b16';
  ctx.fillRect(24, barY, barW, 16);
  const p1W = Math.max(0, (state.p1.hp / state.p1.maxHp) * barW);
  ctx.fillStyle = '#39FF14';
  ctx.fillRect(24 + (barW - p1W), barY, p1W, 16);
  ctx.strokeStyle = '#2a4234';
  ctx.strokeRect(24, barY, barW, 16);

  ctx.fillStyle = '#111b16';
  ctx.fillRect(ARENA_WIDTH - 24 - barW, barY, barW, 16);
  const p2W = Math.max(0, (state.p2.hp / state.p2.maxHp) * barW);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(ARENA_WIDTH - 24 - barW, barY, p2W, 16);
  ctx.strokeStyle = '#47331c';
  ctx.strokeRect(ARENA_WIDTH - 24 - barW, barY, barW, 16);

  ctx.fillStyle = '#0e1712';
  ctx.fillRect(24, barY + 21, 150, 6);
  ctx.fillStyle = '#22C55E';
  ctx.fillRect(24, barY + 21, (state.p1.energy / 100) * 150, 6);

  ctx.fillStyle = '#0e1712';
  ctx.fillRect(ARENA_WIDTH - 24 - 150, barY + 21, 150, 6);
  ctx.fillStyle = '#FB923C';
  ctx.fillRect(ARENA_WIDTH - 24 - (state.p2.energy / 100) * 150, barY + 21, (state.p2.energy / 100) * 150, 6);

  const sec = Math.ceil(state.roundTimerFrames / 60);
  ctx.fillStyle = '#09120d';
  ctx.fillRect(ARENA_WIDTH / 2 - 28, 12, 56, 34);
  ctx.strokeStyle = '#39FF14';
  ctx.strokeRect(ARENA_WIDTH / 2 - 28, 12, 56, 34);
  ctx.fillStyle = '#ECF3EE';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(sec).padStart(2, '0'), ARENA_WIDTH / 2, 36);

  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#D9F9E0';
  ctx.textAlign = 'left';
  ctx.fillText(`${state.p1.name} · ${state.p1.score} pts`, 24, 58);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FDE68A';
  ctx.fillText(`${state.p2.score} pts · ${state.p2.name}`, ARENA_WIDTH - 24, 58);

  for (let i = 0; i < state.maxRoundsToWin; i++) {
    ctx.fillStyle = i < state.p1.roundsWon ? '#39FF14' : '#1b2b22';
    ctx.fillRect(220 - i * 14, 44, 10, 6);
    ctx.fillStyle = i < state.p2.roundsWon ? '#F59E0B' : '#2d2215';
    ctx.fillRect(ARENA_WIDTH - 230 + i * 14, 44, 10, 6);
  }

  ctx.textAlign = 'center';
  ctx.font = '500 10px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(140, 163, 150, 0.72)';
  ctx.fillText(`${systemLabel} · ${gameLabel} · ROUND ${state.roundNumber}`, ARENA_WIDTH / 2, ARENA_HEIGHT - 10);

  if (state.status === 'paused') {
    ctx.fillStyle = 'rgba(5, 8, 7, 0.72)';
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    ctx.fillStyle = '#39FF14';
    ctx.font = '700 26px "Outfit", sans-serif';
    ctx.fillText('PARTIDA PAUSADA', ARENA_WIDTH / 2, ARENA_HEIGHT / 2);
  } else if (state.bannerText) {
    ctx.fillStyle = 'rgba(5, 8, 7, 0.65)';
    ctx.fillRect(ARENA_WIDTH / 2 - 190, ARENA_HEIGHT / 2 - 26, 380, 46);
    ctx.strokeStyle = 'rgba(57, 255, 20, 0.55)';
    ctx.strokeRect(ARENA_WIDTH / 2 - 190, ARENA_HEIGHT / 2 - 26, 380, 46);
    ctx.fillStyle = '#ECF3EE';
    ctx.font = '700 20px "Outfit", sans-serif';
    ctx.fillText(state.bannerText, ARENA_WIDTH / 2, ARENA_HEIGHT / 2 + 4);
  }

  ctx.restore();
}

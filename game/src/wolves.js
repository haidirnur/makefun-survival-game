// LAST EMBER — the wolves: grey shapes that hunt by night. They spawn at the
// map's edge after dark, stalk the forager, bite, and shy away from campfire
// light. A thrown stone drives one off; three stones kill it, and it leaves meat.
import { WOLF } from './config.js';
import { clamp, distance, range } from './random.js';
import { nearestCampfireAny } from './world.js';
import { hurtPlayer } from './player.js';

/** A fresh wolf at the map's edge, already padding toward the player. */
export function spawnWolf(world, player, index) {
  const edge = index % 4;
  const m = 60;
  let x;
  let y;
  if (edge === 0) { x = range(world.rng, 0, 2400); y = m; }
  else if (edge === 1) { x = range(world.rng, 0, 2400); y = 1800 - m; }
  else if (edge === 2) { x = m; y = range(world.rng, 0, 1800); }
  else { x = 2400 - m; y = range(world.rng, 0, 1800); }
  return {
    x, y,
    hp: WOLF.hp,
    speed: WOLF.speed * range(world.rng, 0.9, 1.15),
    state: 'stalk',
    biteTimer: 0,
    howled: false,
    walkPhase: range(world.rng, 0, 6),
    fleeTimer: 0,
  };
}

/** How many wolves the night should hold: more each day, at most five. */
export function wolvesForNight(day) {
  return Math.min(2 + Math.floor(day / 2), 5);
}

/** Move every wolf: stalk, chase, bite, or flee a campfire. Returns events. */
export function updateWolves(world, player, wolves, dt, events) {
  const fire = nearestCampfireAny(world, player.x, player.y);
  for (const wolf of wolves) {
    wolf.walkPhase += dt * 8;
    if (wolf.biteTimer > 0) wolf.biteTimer -= dt;
    if (wolf.fleeTimer > 0) wolf.fleeTimer -= dt;
    const dPlayer = distance(wolf.x, wolf.y, player.x, player.y);
    const dFire = fire ? distance(wolf.x, wolf.y, fire.x, fire.y) : Infinity;

    if (wolf.fleeTimer > 0 || dFire < WOLF.fireFleeRange) {
      // A wolf will not cross firelight: it backs off and circles. With no
      // fire at all, a stung wolf still backs off from the player.
      if (wolf.fleeTimer <= 0) wolf.fleeTimer = 1.2;
      wolf.state = 'flee';
      if (fire) moveAway(wolf, fire.x, fire.y, dt);
      else moveAway(wolf, player.x, player.y, dt);
    } else if (dPlayer < WOLF.chaseRange && !player.dead) {
      wolf.state = 'chase';
      moveToward(wolf, player.x, player.y, dt);
      if (dPlayer < WOLF.biteRange && wolf.biteTimer <= 0) {
        wolf.biteTimer = WOLF.biteCooldown;
        hurtPlayer(world, player, wolf.x, wolf.y, WOLF.biteDamage, events);
      }
    } else {
      wolf.state = 'stalk';
      moveToward(wolf, player.x, player.y, dt * 0.45);
    }
    wolf.x = clamp(wolf.x, 20, 2380);
    wolf.y = clamp(wolf.y, 20, 1780);
  }
  // Stones in flight: a hit costs the wolf one health.
  for (const shot of world.projectiles) {
    shot.t += dt;
    const k = Math.min(shot.t / shot.dur, 1);
    shot.x = shot.x + (shot.tx - shot.x) * k * 0.6;
    shot.y = shot.y + (shot.ty - shot.y) * k * 0.6;
    if (!shot.hit && shot.t >= shot.dur) {
      shot.hit = true;
      if (shot.target && shot.target.hp > 0) {
        shot.target.hp -= 1;
        shot.target.fleeTimer = 0.9;
        events.push({ type: 'stoneHit', x: shot.target.x, y: shot.target.y });
        if (shot.target.hp <= 0) events.push({ type: 'wolfDown', wolf: shot.target });
      }
    }
  }
  world.projectiles = world.projectiles.filter((s) => s.t < s.dur + 0.1);
  const before = wolves.length;
  for (let i = wolves.length - 1; i >= 0; i -= 1) {
    if (wolves[i].hp <= 0) {
      const dead = wolves.splice(i, 1)[0];
      player.inv.meat += WOLF.meatDrop;
      player.wolvesDrivenOff += 1;
      events.push({ type: 'meat', amount: WOLF.meatDrop, x: dead.x, y: dead.y });
    }
  }
  return before - wolves.length;
}

/** At dawn the pack melts back into the treeline. */
export function wolvesLeaveAtDawn(wolves) {
  wolves.length = 0;
}

function moveToward(wolf, tx, ty, dt) {
  const dx = tx - wolf.x;
  const dy = ty - wolf.y;
  const len = Math.hypot(dx, dy) || 1;
  wolf.x += (dx / len) * wolf.speed * dt;
  wolf.y += (dy / len) * wolf.speed * dt;
}

function moveAway(wolf, fx, fy, dt) {
  const dx = wolf.x - fx;
  const dy = wolf.y - fy;
  const len = Math.hypot(dx, dy) || 1;
  wolf.x += (dx / len) * wolf.speed * 1.15 * dt;
  wolf.y += (dy / len) * wolf.speed * 1.15 * dt;
}

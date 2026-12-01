// LAST EMBER — the screenshot scenes behind ?shot=day|night|build|title.
// Each scene plays the real rules forward from a fresh world with a scripted
// forager (walk to a tree, chop it, pick berries, build a fire), then freezes
// the frame at the moment the game looks its best. The same seed always gives
// the same frame, and every pixel is the game's own renderer, never a mockup.
import { distance } from './random.js';
import { buildCampfire, cookSelected, craftTorch, startGatherTarget } from './player.js';
import { spawnWolf } from './wolves.js';

const STEP = 1 / 60;

/** The four shots, in the order they are named in screenshots/. */
export const SHOT_NAMES = ['day', 'night', 'build', 'title'];

/** Drive one staged scene, then leave the state frozen for the screenshot. */
export function stageShot(state, name) {
  const { world, player } = state;
  if (name === 'title') {
    world.clock = 30; // midday behind the title: the valley reads bright
    return;
  }
  if (name === 'day') {
    gatherResource(state, 'tree');
    gatherResource(state, 'bush');
    gatherResource(state, 'tree');
    world.clock = 35;
    const tree = nearestOfKind(world, player, 'tree');
    if (tree) {
      walkTo(state, tree.x, tree.y, 62);
      // Stand south of the trunk, facing it: the forager reads in front of
      // the pine instead of hiding behind it.
      player.x = tree.x - 34;
      player.y = tree.y + 30;
      player.facing = 1;
      startGatherTarget(world, player, { kind: 'tree', obj: tree, x: tree.x, y: tree.y, dist: 0 }, []);
    }
    return;
  }
  if (name === 'build') {
    gatherResource(state, 'tree');
    gatherResource(state, 'tree');
    gatherResource(state, 'rock');
    gatherResource(state, 'rock');
    gatherResource(state, 'bush');
    buildCampfire(world, player, []);
    cookSelected(world, player, []);
    world.clock = 78;
    return;
  }
  if (name === 'night') {
    gatherResource(state, 'tree');
    gatherResource(state, 'tree');
    gatherResource(state, 'tree');
    gatherResource(state, 'rock');
    gatherResource(state, 'rock');
    buildCampfire(world, player, []);
    craftTorch(world, player, []);
    world.clock = 100;
    for (let i = 0; i < 3; i += 1) {
      const wolf = spawnWolf(world, player, i);
      const angle = (i / 3) * Math.PI * 2 + 0.6;
      wolf.x = player.x + Math.cos(angle) * 260;
      wolf.y = player.y + Math.sin(angle) * 200;
      state.wolves.push(wolf);
    }
    return;
  }
}

/** Walk to the nearest resource of a kind and work it until it is spent. */
export function gatherResource(state, kind) {
  const { world, player } = state;
  for (let tries = 0; tries < 20; tries += 1) {
    const target = nearestOfKind(world, player, kind);
    if (!target) return;
    if (distance(player.x, player.y, target.x, target.y) > 62) {
      walkTo(state, target.x, target.y, 62);
    }
    // Aimed, not nearest: a tree beside the rock must not eat the swing.
    startGatherTarget(world, player, { kind, obj: target, x: target.x, y: target.y, dist: 0 }, []);
    stepWorld(state, 0.6);
    if (spent(target, kind)) return;
  }
}

/** Walk toward a point until close, stepping the real update loop. */
export function walkTo(state, x, y, arriveDist) {
  const { player } = state;
  for (let i = 0; i < 60 * 30; i += 1) {
    if (distance(player.x, player.y, x, y) <= arriveDist) break;
    const dx = x - player.x;
    const dy = y - player.y;
    state.input.left = dx < -8;
    state.input.right = dx > 8;
    state.input.up = dy < -8;
    state.input.down = dy > 8;
    stepWorld(state, STEP);
  }
  // Stop dead: stale direction flags would keep the forager drifting.
  state.input.left = false;
  state.input.right = false;
  state.input.up = false;
  state.input.down = false;
}

/** Advance the world and the player by dt with the current scripted input. */
export function stepWorld(state, dt) {
  state.update(dt, true);
}

function nearestOfKind(world, player, kind) {
  let best = null;
  let bestDist = Infinity;
  const consider = (obj, x, y, ok) => {
    if (!ok) return;
    const d = distance(player.x, player.y, x, y);
    if (d < bestDist) {
      best = obj;
      bestDist = d;
    }
  };
  if (kind === 'tree') for (const t of world.trees) consider(t, t.x, t.y, !t.stump);
  if (kind === 'bush') for (const b of world.bushes) consider(b, b.x, b.y, b.berries > 0);
  if (kind === 'rock') for (const r of world.rocks) consider(r, r.x, r.y, r.hits < 2);
  if (kind === 'mushroom') for (const m of world.mushrooms) consider(m, m.x, m.y, !m.taken);
  return best;
}

function spent(obj, kind) {
  if (kind === 'tree') return obj.stump;
  if (kind === 'bush') return obj.berries === 0;
  if (kind === 'rock') return obj.hits >= 2;
  return obj.taken;
}

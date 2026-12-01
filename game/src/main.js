// LAST EMBER — the boot and the loop: title, play, pause and game over, the
// day's events (dawn, dusk, night) and what they sound like, and the ?shot=
// scenes the screenshots come from. One state object holds the whole game.
import { DAY_LENGTH, ITEMS, VIEW } from './config.js';
import { clamp } from './random.js';
import { createWorld, showMessage, updateWorld } from './world.js';
import { buildCampfire, cookSelected, craftTorch, createPlayer, eatSelected, interactPrompt, nearestInteractable, startGather, throwStoneAt, updatePlayer } from './player.js';
import { spawnWolf, updateWolves, wolvesForNight, wolvesLeaveAtDawn } from './wolves.js';
import { bindInput, createInput, endFrame, wasPressed } from './input.js';
import { drawGame, drawGameOver, drawPaused, drawTitle, cameraFor } from './render.js';
import { ensureAudio, setFireCrackle, sfx, toggleMute } from './audio.js';
import { SHOT_NAMES, stageShot } from './shots.js';

/** The whole game in one object: world, player, wolves, screen, and clock. */
export function createState(seed) {
  const world = createWorld(seed);
  const player = createPlayer();
  const state = {
    world,
    player,
    wolves: [],
    input: createInput(),
    screen: 'title',
    time: 0,
    nightSpawned: false,
    seed,
  };
  state.update = (dt, silent) => updatePlay(state, dt, silent);
  return state;
}

/** One tick of the live game: clock, player, wolves, and the day's events. */
export function updatePlay(state, dt, silent) {
  const { world, player } = state;
  const events = [];
  updateWorld(world, dt, events);
  updatePlayer(world, player, state.input, dt, events);
  updateWolves(world, player, state.wolves, dt, events);
  for (const event of events) handleEvent(state, event, silent);
  if (player.dead && state.screen === 'play') {
    state.screen = 'over';
    if (!silent) sfx.gameOver();
    setFireCrackle(false);
  }
  // A fire nearby crackles; away from one it falls silent.
  if (!silent) {
    const nearFire = world.campfires.some((f) => Math.hypot(f.x - player.x, f.y - player.y) < 320);
    setFireCrackle(nearFire);
  }
}

/** What each event means: messages, wolf spawns, and its sound. */
export function handleEvent(state, event, silent) {
  const { world, player } = state;
  if (silent) {
    // Staged shots still need the day's bookkeeping, never its noise.
    if (event.type === 'dawn') {
      wolvesLeaveAtDawn(state.wolves);
      player.daysSurvived = world.day - 1;
    }
    return;
  }
  switch (event.type) {
    case 'dawn':
      wolvesLeaveAtDawn(state.wolves);
      player.daysSurvived = world.day - 1;
      state.nightSpawned = false;
      showMessage(world, `Day ${world.day} — you survived the night`, 4);
      sfx.dawn();
      break;
    case 'dusk':
      showMessage(world, 'Dusk — build a fire before dark', 4);
      sfx.dusk();
      break;
    case 'night': {
      showMessage(world, 'Night falls — the wolves are hunting', 4);
      const count = wolvesForNight(world.day);
      for (let i = 0; i < count; i += 1) state.wolves.push(spawnWolf(world, player, i));
      state.nightSpawned = true;
      sfx.howl();
      break;
    }
    case 'chop': sfx.chop(); break;
    case 'chip': sfx.chip(); break;
    case 'gathered': sfx.pickup(); break;
    case 'ate': sfx.eat(); break;
    case 'cooked': sfx.craft(); break;
    case 'builtFire': sfx.build(); break;
    case 'torchLit': sfx.craft(); break;
    case 'feedFire': sfx.build(); break;
    case 'threw': sfx.threw(); break;
    case 'stoneHit': sfx.stoneHit(); break;
    case 'bitten': sfx.bite(); break;
    case 'meat': showMessage(world, `Wolf down — +${event.amount} wolf meat`, 3); break;
    default: break;
  }
}

/** Start a fresh run from the title screen. */
export function startRun(state) {
  const seed = state.seed;
  const fresh = createState(seed);
  state.world = fresh.world;
  state.player = fresh.player;
  state.wolves = fresh.wolves;
  state.screen = 'play';
  state.time = 0;
  state.nightSpawned = false;
  showMessage(state.world, 'Day 1 — gather wood and berries before dark', 5);
}

/** Read this frame's keys and clicks for the current screen. */
export function handleScreenInput(state) {
  const { input, player, world } = state;
  if (wasPressed(input, 'KeyM')) {
    const muted = toggleMute();
    showMessage(world, muted ? 'Sound off (M to turn back on)' : 'Sound on', 2);
  }
  if (state.screen === 'title') {
    if (wasPressed(input, 'Enter') || wasPressed(input, 'Space') || input.clicked) {
      ensureAudio();
      sfx.click();
      startRun(state);
    }
    return;
  }
  if (state.screen === 'over') {
    if (wasPressed(input, 'KeyR') || wasPressed(input, 'Enter') || input.clicked) {
      sfx.click();
      startRun(state);
    }
    return;
  }
  if (state.screen === 'paused') {
    if (wasPressed(input, 'KeyP') || wasPressed(input, 'Escape')) state.screen = 'play';
    return;
  }
  // Playing.
  if (wasPressed(input, 'KeyP') || wasPressed(input, 'Escape')) {
    state.screen = 'paused';
    return;
  }
  if (wasPressed(input, 'KeyE')) startGather(world, player, []);
  if (wasPressed(input, 'KeyB')) buildCampfire(world, player, []);
  if (wasPressed(input, 'KeyT')) craftTorch(world, player, []);
  if (wasPressed(input, 'KeyQ')) eatSelected(world, player, []);
  if (wasPressed(input, 'KeyC')) cookSelected(world, player, []);
  if (wasPressed(input, 'KeyF')) {
    const target = nearestInteractable(world, player);
    if (target && target.kind === 'campfire') {
      if (player.inv.wood > 0) {
        player.inv.wood -= 1;
        target.obj.fuel += 60;
        showMessage(world, 'You feed the fire — it roars higher', 2);
        sfx.build();
      } else {
        cookSelected(world, player, []);
      }
    }
  }
  for (let i = 0; i < ITEMS.length; i += 1) {
    if (wasPressed(input, `Digit${i + 1}`)) player.selected = ITEMS[i].id;
  }
  if (input.clicked) {
    const cam = cameraFor(player);
    const wx = input.clickX + cam.x;
    const wy = input.clickY + cam.y;
    const clickEvents = [];
    const threw = throwStoneAt(world, player, state.wolves, wx, wy, clickEvents);
    if (!threw) {
      const target = nearestInteractable(world, player);
      if (target && Math.hypot(target.x - wx, target.y - wy) < 50) {
        startGather(world, player, clickEvents);
      } else {
        player.moveTarget = { x: clamp(wx, 24, 2400 - 24), y: clamp(wy, 24, 1800 - 24) };
      }
    }
    for (const event of clickEvents) handleEvent(state, event, false);
  }
}

/** The frame loop: read input, tick the screen that is up, draw it. */
export function frame(state, ctx, now) {
  const dt = Math.min((now - state.time) / 1000 || 0.016, 0.05);
  state.time = now;
  handleScreenInput(state);
  if (state.screen === 'play') {
    state.update(dt, false);
  } else if (state.screen === 'title') {
    // The title's valley breathes: its clock creeps, so the light moves.
    state.world.clock = (state.world.clock + dt * 0.4) % DAY_LENGTH;
    updateWorld(state.world, 0, []);
  }
  draw(state, ctx, now / 1000);
  endFrame(state.input);
}

/** Draw whichever screen is up. */
export function draw(state, ctx, time) {
  if (state.screen === 'title') drawTitle(ctx, state, time);
  else if (state.screen === 'paused') {
    drawGame(ctx, state, time);
    drawPaused(ctx);
  } else if (state.screen === 'over') {
    drawGame(ctx, state, time);
    drawGameOver(ctx, state);
  } else drawGame(ctx, state, time);
}

/** Boot: canvas, input, the loop — or one frozen screenshot scene. */
export function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || '7');
  const shot = params.get('shot');
  const state = createState(seed);
  bindInput(canvas, state.input);
  state.time = performance.now();
  window.__game = state;
  if (shot && SHOT_NAMES.includes(shot)) {
    state.screen = 'play';
    stageShot(state, shot);
    if (shot === 'title') state.screen = 'title';
    draw(state, ctx, 12);
    document.title = 'shot-ready';
    return state;
  }
  const loop = (now) => {
    frame(state, ctx, now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return state;
}

boot();

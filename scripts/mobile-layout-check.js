// Self-check for mobile one-hand layout, 360° virtual joystick math, and context controls
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('src/views/styles/main.css', 'utf8');

// 1. Verify required mobile DOM hooks & CSS rules exist
for (const id of ['touch-joystick', 'touch-stick-knob', 'touch-jump', 'touch-guard-btn', 'touch-descend-btn', 'touch-nimbus-btn', 'touch-kame-btn', 'hand-mode-btn', 'radar-canvas']) {
  assert(html.includes(`id="${id}"`), `Missing #${id} in index.html`);
}
for (const cls of ['mobile-one-right', 'mobile-one-left', 'mobile-two-hand', 'is-nimbus', 'story-cinema #hud-root', 'viewport-fit=cover']) {
  assert(css.includes(cls) || html.includes(cls), `Missing mobile rule/meta: ${cls}`);
}

// 2. Load real GameStateModel, HudView, InputController, PlayerController, GameController in VM
const elMap = new Map();
const makeEl = (id) => {
  const listeners = {};
  return {
    id,
    innerText: '',
    innerHTML: '',
    title: '',
    style: {},
    listeners,
    attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k] || null; },
    getBoundingClientRect: () => ({ left: 100, top: 500, width: 112, height: 112 }),
    setPointerCapture() {},
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    emit(type, ev = {}) {
      ev.preventDefault = ev.preventDefault || (() => {});
      (listeners[type] || []).forEach(fn => fn(ev));
    },
    classList: {
      _s: new Set(),
      add(...cs) { cs.forEach(c => this._s.add(c)); },
      remove(...cs) { cs.forEach(c => this._s.delete(c)); },
      toggle(c, f) { if (f === undefined) this._s.has(c) ? this._s.delete(c) : this._s.add(c); else if (f) this._s.add(c); else this._s.delete(c); },
      contains(c) { return this._s.has(c); }
    }
  };
};
const getEl = (id) => { if (!elMap.has(id)) elMap.set(id, makeEl(id)); return elMap.get(id); };
const store = {};
const sandbox = {
  console, Math, Array, Object, Set, Map, Date, Number, String, Boolean, parseInt,
  setTimeout: () => 1, clearTimeout: () => {}, requestAnimationFrame: () => 1,
  performance: { now: () => 1000 },
  innerWidth: 390, innerHeight: 844, devicePixelRatio: 2,
  localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = String(v); } },
  addEventListener() {},
  THREE: {
    Vector3: function(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; this.set = (a, b, c) => { this.x = a; this.y = b; this.z = c; return this; }; this.normalize = () => this; },
    MathUtils: { clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)), lerp: (a, b, t) => a + (b - a) * t }
  },
  document: {
    readyState: 'loading',
    body: makeEl('body'),
    getElementById: getEl,
    querySelectorAll: () => [],
    addEventListener() {}
  }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

for (const file of [
  'src/config/GameConfig.js',
  'src/utils/MathUtils.js',
  'src/models/GameStateModel.js',
  'src/models/PlayerModel.js',
  'src/views/HudView.js',
  'src/controllers/PlayerController.js',
  'src/controllers/InputController.js',
  'src/controllers/GameController.js'
]) {
  vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file });
}

const G = sandbox.Game;
G.Views.AudioView = { init() {} };
G.Views.SceneView = { canvas: makeEl('game-canvas'), handleResize() {} };
G.Controllers.WorldController = { triggerRadarPulse() {} };
G.Models.PlayerModel.init(0, 14, 26);
G.Models.GameStateModel.started = true;

// 3. Test joystick math: deadzone, forward, clamping & auto-sprint threshold
const ic = G.Controllers.InputController;
const dead = ic.computeJoystickState(2, 2, 38);
assert.strictEqual(dead.active, false);
assert.strictEqual(dead.sprint, false);

const walkFwd = ic.computeJoystickState(0, -20, 38);
assert.strictEqual(walkFwd.active, true);
assert(walkFwd.y > 0.5 && walkFwd.y < 0.6, 'dragging up should move forward');
assert.strictEqual(walkFwd.sprint, false);

const sprintDiag = ic.computeJoystickState(60, -60, 38);
assert.strictEqual(sprintDiag.active, true);
assert.strictEqual(sprintDiag.sprint, true);
assert(Math.hypot(sprintDiag.x, sprintDiag.y) <= 1.001, 'stick output must be clamped to unit circle');

// 4. Test portrait auto-default -> one-right, cycle -> one-left -> two-hand -> one-right
const gc = G.Controllers.GameController;
gc.initMobileLayout();
assert.strictEqual(G.Models.GameStateModel.mobileLayout, 'one-right');
assert(sandbox.document.body.classList.contains('mobile-one-right'));

gc.cycleMobileLayout();
assert.strictEqual(G.Models.GameStateModel.mobileLayout, 'one-left');
assert.strictEqual(store['kid_goku_mobile_layout_v1'], 'one-left');
assert(sandbox.document.body.classList.contains('mobile-one-left'));

gc.cycleMobileLayout();
assert.strictEqual(G.Models.GameStateModel.mobileLayout, 'two-hand');
assert(sandbox.document.body.classList.contains('mobile-two-hand'));

// 5. Test touch controls: joystick pointer capture/release, jump cancel, smart Parry/Descend button
ic._bindTouchControls();
const joyEl = getEl('touch-joystick');
joyEl.emit('pointerdown', { pointerId: 7, clientX: 156, clientY: 556 });
joyEl.emit('pointermove', { pointerId: 7, clientX: 156, clientY: 500 });
assert.strictEqual(G.Models.GameStateModel.joy.active, true);
assert.strictEqual(G.Models.GameStateModel.isSprintHeld(), true);
const move = G.Controllers.PlayerController.computeMovementInput();
assert(move.inputLen > 0.9 && move.moveZ > 0.9, 'joystick forward must drive PlayerController movement');
joyEl.emit('pointercancel', { pointerId: 7 });
assert.strictEqual(G.Models.GameStateModel.joy.active, false);
assert.strictEqual(G.Models.GameStateModel.isSprintHeld(), false);

// Jump releases safely on pointercancel
const jumpEl = getEl('touch-jump');
jumpEl.emit('pointerdown', {});
assert.strictEqual(G.Models.GameStateModel.keys.space, true);
jumpEl.emit('pointercancel', {});
assert.strictEqual(G.Models.GameStateModel.keys.space, false);

// Ground Guard/Parry + Flight Descend hold buttons + adaptive body.is-nimbus state
const guardEl = getEl('touch-guard-btn');
const descendEl = getEl('touch-descend-btn');
const nimbusEl = getEl('touch-nimbus-btn');
const kameEl = getEl('touch-kame-btn');

G.Models.PlayerModel.isNimbus = false;
guardEl.emit('pointerdown', {});
assert.strictEqual(G.Models.GameStateModel.keys.b, true);
assert(G.Models.PlayerModel.perfectParryTimer > 0);
assert(guardEl.classList.contains('pressed'));
guardEl.emit('pointerleave', {});
assert.strictEqual(G.Models.GameStateModel.keys.b, false);
assert(!guardEl.classList.contains('pressed'));

G.Models.PlayerModel.isNimbus = true;
G.Views.HudView.updateVitals(G.Models.PlayerModel, G.Models.GameStateModel.keys, { getSurfaceType: () => 'grass' }, false);
assert(sandbox.document.body.classList.contains('is-nimbus'), 'body.is-nimbus must be active during flight');
assert(jumpEl.innerHTML.includes('Naik'), 'jump btn should show Naik on Nimbus');
assert(nimbusEl.classList.contains('is-active') && nimbusEl.innerHTML.includes('Lepas'), 'nimbus btn should highlight & say Lepas');
descendEl.emit('pointerdown', {});
assert.strictEqual(G.Models.GameStateModel.keys.c, true);
descendEl.emit('pointercancel', {});
assert.strictEqual(G.Models.GameStateModel.keys.c, false);

// Ki readiness indicator dims Kamehameha button below 35 Ki
G.Views.HudView.updateKiBar(20);
assert(kameEl.classList.contains('is-dim'), 'kame button should dim when Ki < 35');
G.Views.HudView.updateKiBar(60);
assert(!kameEl.classList.contains('is-dim'), 'kame button should light up when Ki >= 35');

// Mobile NPC prompt uses tap wording instead of keyboard [T]
G.Views.HudView.updateNpcPrompt({ name: 'Kakek Gohan' }, true, false);
assert(getEl('npc-prompt').innerText.includes('Tap'), 'mobile NPC prompt should say Tap instead of [T]');

// 6. Test Shenlong 3-wish lifecycle + dramatic BGM retention + smooth departure
vm.runInContext(fs.readFileSync('src/controllers/WorldController.js', 'utf8'), sandbox, { filename: 'src/controllers/WorldController.js' });
const wishAudioCalls = [];
G.Models.SaveModel = { recordWish() {} };
G.Views.AudioView.playShenronSummon = () => {};
G.Views.AudioView.playWishGranted = (isFinal) => { wishAudioCalls.push(!!isFinal); };
G.Views.AudioView.setBgmMode = () => {};
G.Views.VfxView = { spawnParticle() {}, spawnShockwaveRing() {} };
G.Views.WorldView = {
  waterY: 1.5,
  getTerrainHeight: () => 14,
  shenronGroup: { position: { set() {} }, lookAt() {}, visible: false },
  dragonBalls: [],
  scatterDragonBallsAgain() {},
  updateWorld() {}
};
G.Controllers.PlayerController.toggleNimbus = () => { G.Models.PlayerModel.isNimbus = true; };
G.Controllers.EnemyController = { reset() {} };
const wc = G.Controllers.WorldController;
wc.summonShenron();
assert.strictEqual(G.Models.GameStateModel.shenron.active, true);
assert.strictEqual(G.Models.GameStateModel.shenron.wishesLeft, 3);
assert(sandbox.document.body.classList.contains('shenron-summon'));
// Smooth emergence triggers synced roar at 1.85s and modal at 3.55s
wc.updateShenron(1.9);
assert.strictEqual(G.Models.GameStateModel.shenron.roarPlayed, true);
assert(G.Models.GameStateModel.shenron.roarTimer > 0);
wc.updateShenron(1.7);
assert.strictEqual(G.Models.GameStateModel.shenron.modalShown, true);

wc.grantWish('aura');
assert.strictEqual(G.Models.GameStateModel.shenron.wishesLeft, 2);
assert.strictEqual(G.Models.GameStateModel.wishSuperAura, true);
wc.grantWish('aura'); // duplicate wish must not consume another wish
assert.strictEqual(G.Models.GameStateModel.shenron.wishesLeft, 2);
wc.grantWish('kame');
assert.strictEqual(G.Models.GameStateModel.shenron.wishesLeft, 1);
assert.strictEqual(G.Models.GameStateModel.wishUltraKame, true);
wc.grantWish('senzu');
assert.strictEqual(G.Models.GameStateModel.shenron.wishesLeft, 0);
assert.strictEqual(G.Models.GameStateModel.shenron.departing, true, '3rd wish must trigger smooth departure');
assert.strictEqual(G.Models.PlayerModel.maxHp, 200);
assert.deepStrictEqual(wishAudioCalls, [false, false, true], 'Shenlong dramatic BGM must stay active until final wish');
// Complete smooth 1.35s skyward departure
wc.updateShenron(1.4);
assert.strictEqual(G.Models.GameStateModel.shenron.active, false);
assert.strictEqual(G.Models.GameStateModel.shenron.departing, false);
assert.strictEqual(G.Views.WorldView.shenronGroup.visible, false);
assert(!sandbox.document.body.classList.contains('shenron-summon'));

console.log('MOBILE ONE-HAND LAYOUT, JOYSTICK & SHENLONG 3-WISH SELF-CHECK PASSED!');

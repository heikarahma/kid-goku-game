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
const timers = new Map();
let nextTimerId = 1;
const sandbox = {
  console, Math, Array, Object, Set, Map, Date, Number, String, Boolean, parseInt, JSON,
  setTimeout: (fn) => { const id = nextTimerId++; timers.set(id, fn); return id; },
  clearTimeout: (id) => { timers.delete(id); },
  requestAnimationFrame: () => 1,
  performance: { now: () => 1000 },
  innerWidth: 390, innerHeight: 844, devicePixelRatio: 2,
  localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = String(v); } },
  addEventListener() {},
  THREE: {
    Vector3: function(x = 0, y = 0, z = 0) {
      this.x = x; this.y = y; this.z = z;
      this.set = (a, b, c) => { this.x = a; this.y = b; this.z = c; return this; };
      this.copy = (v) => { this.x = v.x; this.y = v.y; this.z = v.z; return this; };
      this.normalize = () => this;
      this.distanceTo = (v) => Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z);
    },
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

// 7. Audit regression checks: zzfx classic parse, F3 perf overlay, BGM stall clamp,
//    NPC cooldown, saved Side Stories, and Praroro ball-steal vs Shenlong race
vm.runInContext(fs.readFileSync('libs/zzfx.js', 'utf8'), sandbox, { filename: 'libs/zzfx.js' });
assert.strictEqual(typeof sandbox.zzfx, 'function', 'libs/zzfx.js must parse in classic <script> mode');

// F3 perf overlay: opens on first toggle, stays silent while hidden
const perfEl = getEl('perf-overlay');
perfEl.innerText = '';
G.Views.HudView.updatePerfOverlay(0.016, { info: { render: { calls: 10, triangles: 100 } } }, 0);
assert.strictEqual(perfEl.innerText, '', 'hidden perf overlay must not mutate DOM every frame');
G.Views.HudView.togglePerfOverlay();
assert(perfEl.classList.contains('visible'), 'first F3 press must open perf overlay');
G.Views.HudView.togglePerfOverlay();
assert(!perfEl.classList.contains('visible'), 'second F3 press must close perf overlay');

// AudioView: skips duplicate HTTP prefetch when embedded SFX exist + clamps background-tab BGM catch-up
let audioFetchCalls = 0;
sandbox.location = { protocol: 'https:' };
sandbox.fetch = () => { audioFetchCalls++; return Promise.resolve({ ok: false }); };
sandbox.PROJECT_KAME_AUDIO_B64 = 'data:audio/mp3;base64,AA==';
sandbox.PROJECT_OSSU_AUDIO_B64 = 'data:audio/wav;base64,AA==';
vm.runInContext(fs.readFileSync('src/views/AudioView.js', 'utf8'), sandbox, { filename: 'src/views/AudioView.js' });
assert.strictEqual(audioFetchCalls, 0, 'AudioView must not prefetch MP3/WAV when embedded SFX bundles are loaded');
let bgmStepsFired = 0;
const av = G.Views.AudioView;
av.ctx = { currentTime: 200 };
av.bgmMode = 'explore';
av.nextNoteTime = 10; // simulated 190s background tab pause
av._triggerBgmStep = () => { bgmStepsFired++; };
av._scheduleBgm();
av.ctx = null;
assert(bgmStepsFired >= 1 && bgmStepsFired <= 3, `BGM stall clamp must prevent burst (fired ${bgmStepsFired})`);

// NpcController: enforces rewardCooldown between buffs
vm.runInContext(fs.readFileSync('src/controllers/NpcController.js', 'utf8'), sandbox, { filename: 'src/controllers/NpcController.js' });
const npcCtrl = G.Controllers.NpcController;
const testNpc = { id: 'karin', name: 'Master Karin', pos: new sandbox.THREE.Vector3(0, 0, 0), rewardCooldown: 0 };
npcCtrl.npcs = [testNpc];
npcCtrl.nearestNpc = testNpc;
let talks = 0, cooldowns = 0;
assert.strictEqual(npcCtrl.interact({ onTalk: () => talks++, onCooldown: () => cooldowns++ }), true);
assert.strictEqual(npcCtrl.interact({ onTalk: () => talks++, onCooldown: () => cooldowns++ }), false);
assert.strictEqual(talks, 1);
assert.strictEqual(cooldowns, 1);
npcCtrl.update(16, 1, new sandbox.THREE.Vector3(0, 0, 0));
assert.strictEqual(npcCtrl.interact({ onTalk: () => talks++, onCooldown: () => cooldowns++ }), true);
assert.strictEqual(talks, 2);

// StoryController: archived stories saved in SaveModel stay readable after reload
vm.runInContext(fs.readFileSync('src/models/SaveModel.js', 'utf8'), sandbox, { filename: 'src/models/SaveModel.js' });
vm.runInContext(fs.readFileSync('src/models/StoryModel.js', 'utf8'), sandbox, { filename: 'src/models/StoryModel.js' });
vm.runInContext(fs.readFileSync('src/controllers/StoryController.js', 'utf8'), sandbox, { filename: 'src/controllers/StoryController.js' });
let renderedStoryBall = null;
G.Views.StoryView = { renderStory(id) { renderedStoryBall = id; }, hide() {}, skipTypewriter() {} };
G.Models.PlayerModel.collectedBallIds = [];
G.Models.PlayerModel.collectedCount = 0;
G.Models.SaveModel.unlockStory(4);
G.Models.SaveModel.unlockStory(7);
G.Controllers.StoryController.openCollected(4);
assert.strictEqual(renderedStoryBall, 4, 'saved unlocked story must open even before re-collecting ball');
G.Controllers.StoryController.stepChapter(1);
assert.strictEqual(renderedStoryBall, 7, 'stepChapter must navigate across saved unlocked stories');

// CombatController: block protects balls; unblocked steal cancels pending Shenlong summon; recovery re-schedules
vm.runInContext(fs.readFileSync('src/controllers/CombatController.js', 'utf8'), sandbox, { filename: 'src/controllers/CombatController.js' });
G.Views.AudioView.playCombatHit = () => {};
G.Views.AudioView.playEnemySteal = () => {};
G.Views.AudioView.playBallCollect = () => {};
G.Views.WorldView.dragonBalls = [1, 2, 3, 4, 5, 6, 7].map(id => ({ id, collected: true, stolenByEnemy: false, mesh: { visible: false } }));
G.Views.WorldView.altarPedestals = [];
G.Models.PlayerModel.collectedBallIds = [1, 2, 3, 4, 5, 6, 7];
G.Models.PlayerModel.collectedCount = 7;
G.Models.PlayerModel.isNimbus = false;
G.Models.PlayerModel.invulnTimer = 0;
G.Models.PlayerModel.hp = 100;
G.Models.GameStateModel.kamePhase = 'NONE';
G.Models.GameStateModel.shenron.active = false;
G.Controllers.EnemyController.stolenBallId = null;

const hooks = G.Controllers.CombatController.getEnemyCombatHooks();
// Guard blocks steal
G.Models.PlayerModel.isBlocking = true;
assert.strictEqual(hooks.onHitPlayer({ x: 1, z: 0 }), null, 'blocking must prevent Praroro from stealing a ball');
assert.strictEqual(G.Models.PlayerModel.collectedCount, 7);

// Pending Shenlong summon gets cancelled if Praroro steals 7th ball before timer fires
timers.clear();
wc.scheduleShenronSummon(3800, false);
assert(wc._summonTimer !== null, 'scheduleShenronSummon must arm _summonTimer');
G.Models.PlayerModel.isBlocking = false;
G.Models.PlayerModel.invulnTimer = 0;
const stolenId = hooks.onHitPlayer({ x: 1, z: 0 });
assert.strictEqual(stolenId, 7);
assert.strictEqual(G.Models.PlayerModel.collectedCount, 6);
assert.strictEqual(G.Views.WorldView.dragonBalls[6].stolenByEnemy, true);
assert.strictEqual(wc._summonTimer, null, 'stealing a ball must cancel pending Shenlong summon timer');
for (const fn of [...timers.values()]) fn();
assert.strictEqual(G.Models.GameStateModel.shenron.active, false, 'flushing timers after steal must not summon Shenlong');

// Recovering the stolen 7th ball restores count and schedules Shenlong summon cleanly
timers.clear();
hooks.onBallRecovered(7, { x: 0, y: 14, z: 0 });
assert.strictEqual(G.Models.PlayerModel.collectedCount, 7);
assert.strictEqual(G.Views.WorldView.dragonBalls[6].stolenByEnemy, false);
assert(wc._summonTimer !== null, 'recovering 7th ball must schedule Shenlong summon');
for (const fn of [...timers.values()]) fn();
assert.strictEqual(G.Models.GameStateModel.shenron.active, true, 'scheduled Shenlong summon must activate at 7/7 balls');

console.log('ALL LAYOUT, COMBAT, AUDIO, STORY, NPC & SHENLONG SELF-CHECKS PASSED!');

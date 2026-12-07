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
    Vector3: function V3(x = 0, y = 0, z = 0) {
      this.x = x; this.y = y; this.z = z;
      this.set = (a, b, c) => { this.x = a; this.y = b; this.z = c; return this; };
      this.copy = (v) => { this.x = v.x; this.y = v.y; this.z = v.z; return this; };
      this.clone = () => new V3(this.x, this.y, this.z);
      this.add = (v) => { this.x += v.x; this.y += v.y; this.z += v.z; return this; };
      this.applyAxisAngle = () => this;
      this.addScaledVector = (v, s) => { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; };
      this.multiplyScalar = (s) => { this.x *= s; this.y *= s; this.z *= s; return this; };
      this.lengthSq = () => this.x * this.x + this.y * this.y + this.z * this.z;
      this.normalize = () => { const l = Math.hypot(this.x, this.y, this.z) || 1; this.x /= l; this.y /= l; this.z /= l; return this; };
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
G.Controllers.StoryController.close();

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

// 8. Second-audit regression checks: Side Story pause, stolen-ball Radar, ZzFX shared context,
//    Kamehameha dt timer, TerrainPhysics, EnemyController AI, Guardian parry & clean globals
G.Models.GameStateModel.shenron.active = false;
G.Models.GameStateModel.keys.w = true;
G.Controllers.StoryController.show(4, false);
assert.strictEqual(G.Models.GameStateModel.isCutsceneActive(), true, 'Side Story must mark cutscene active');
assert.strictEqual(G.Models.GameStateModel.keys.w, false, 'opening Side Story must reset held movement keys');
assert.strictEqual(G.Controllers.PlayerController.computeMovementInput().inputLen, 0, 'movement must pause during Side Story');
G.Models.PlayerModel.isBlocking = false;
G.Models.PlayerModel.invulnTimer = 0;
assert.strictEqual(hooks.onHitPlayer({ x: 1, z: 0 }), null, 'Praroro must not hit or steal balls during Side Story');
G.Controllers.StoryController.close();
assert.strictEqual(G.Models.GameStateModel.isCutsceneActive(), false);

// Stolen Dragon Ball is skipped by getNearestDragonBall() and RadarView shows Praroro chase readout
G.Views.WorldView.dragonBalls = [
  { id: 1, collected: true, stolenByEnemy: false, x: 0, z: 0, mesh: { position: new sandbox.THREE.Vector3(0, 14, 0) } },
  { id: 7, collected: false, stolenByEnemy: true, x: 5, z: 5, mesh: { position: new sandbox.THREE.Vector3(5, 14, 5) } }
];
assert.strictEqual(wc.getNearestDragonBall(), null, 'stolen Dragon Ball must not be reported at its empty spawn');
vm.runInContext(fs.readFileSync('src/views/RadarView.js', 'utf8'), sandbox, { filename: 'src/views/RadarView.js' });
const mock2d = {
  clearRect() {}, save() {}, restore() {}, beginPath() {}, arc() {}, fill() {}, stroke() {}, clip() {},
  moveTo() {}, lineTo() {}, closePath() {}, translate() {}, rotate() {}, fillRect() {}, strokeRect() {},
  createRadialGradient: () => ({ addColorStop() {} })
};
const radarCanvas = getEl('radar-canvas');
radarCanvas.width = 120; radarCanvas.height = 120;
radarCanvas.getContext = () => mock2d;
G.Views.RadarView.init();
G.Views.RadarView.draw(0.016, {
  player: G.Models.PlayerModel,
  gameState: G.Models.GameStateModel,
  worldView: G.Views.WorldView,
  enemyController: { stolenBallId: 7, group: { visible: true }, state: 'ESCAPE', pos: new sandbox.THREE.Vector3(40, 14, 40) },
  nearestBall: wc.getNearestDragonBall()
});
assert(getEl('radar-readout').innerText.includes('PRARORO'), 'radar readout must prompt chasing Praroro instead of 7/7 LENGKAP');

// ZzFX shares AudioView AudioContext & mastered sfxBus (no duplicate AudioContext)
const makeNode = () => ({
  gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} },
  threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 },
  delayTime: { value: 0 }, frequency: { value: 0, setTargetAtTime() {} }, Q: { value: 0 },
  connect() { return this; }, start() {}, stop() {}
});
sandbox.AudioContext = function FakeAudioContext() {
  this.sampleRate = 44100; this.currentTime = 0; this.state = 'running'; this.destination = {};
  this.createDynamicsCompressor = makeNode;
  this.createGain = makeNode;
  this.createConvolver = makeNode;
  this.createDelay = makeNode;
  this.createBiquadFilter = makeNode;
  this.createBufferSource = makeNode;
  this.createBuffer = (ch, len) => ({ getChannelData: () => new Float32Array(len) });
  this.resume = () => Promise.resolve();
};
sandbox.setInterval = () => 1;
av.ctx = null; av.ambience = null; av.bgmTimer = null;
av.init();
assert.strictEqual(vm.runInContext('ZZFX.audioContext', sandbox), av.ctx, 'ZZFX must reuse AudioView AudioContext');
assert.strictEqual(vm.runInContext('ZZFX.destination', sandbox), av.sfxBus, 'ZZFX must route through mastered sfxBus');
av.ctx = null;

// Kamehameha timer advances by dt (immune to wall-clock tab-switch jumps)
const fakeMesh = () => ({ visible: false, position: new sandbox.THREE.Vector3(), rotation: { x: 0, y: 0, z: 0, order: 'XYZ' }, scale: { set() {}, setScalar() {} }, material: { opacity: 1, color: { setHex() {} } } });
G.Views.PlayerView = {
  kameGroup: fakeMesh(), kiSphere: fakeMesh(), kiBeamCore: fakeMesh(), kiBeamOuter: fakeMesh(),
  kiHelix1: fakeMesh(), kiHelix2: fakeMesh(), kiCoreGlow: fakeMesh(), beamPulseRings: [],
  kameLight: { intensity: 0 }, updateNimbusVisuals() {}, updateVaultPoleAndFlipVisuals() {}
};
G.Views.AudioView.playKamehameha = () => ({ chargeMs: 1400, blastMs: 1400 });
G.Models.GameStateModel.ki = 100;
G.Models.GameStateModel.kamePhase = 'NONE';
G.Controllers.CombatController.fireKamehameha();
sandbox.performance.now = () => 999999; // simulate 999s tab switch jump
G.Controllers.CombatController.updateKamehameha(0.05, 1.0);
assert.strictEqual(G.Models.GameStateModel.kamePhase, 'CHARGE', 'Kamehameha must use clamped dt, not wall-clock performance.now()');
G.Controllers.CombatController.finishKamehameha();

// TerrainPhysics + PlayerController.updatePhysics (floor clamp, boundary keep-in, solid cylinder collision)
vm.runInContext(fs.readFileSync('src/utils/TerrainPhysics.js', 'utf8'), sandbox, { filename: 'src/utils/TerrainPhysics.js' });
const TP = G.Utils.TerrainPhysics;
const mockWorld = {
  worldSize: 2800, playableRadius: 1020, waterY: 0.5, terrainSegs: 160, terrainGrid: null,
  pillars: [], flatZones: [{ x: 0, z: 28, r: 34, blendR: 68, targetY: 14 }],
  platforms: [{ shape: 'circle', x: -360, z: -260, r: 12, y: 195 }],
  colliders: [{ shape: 'cylinder', x: 10, z: 0, r: 3, minY: 0, topY: 30 }],
  trees: [], destructibles: []
};
assert(Math.abs(TP.getTerrainHeight(mockWorld, 0, 28) - 14) < 0.01, 'flatZone spawn height must be 14');
assert.strictEqual(TP.getGroundHeight(mockWorld, -360, -260, 196), 195, 'Korin summit platform must support landing');
const colPos = new sandbox.THREE.Vector3(11.5, 14, 0);
const colVel = new sandbox.THREE.Vector3(-10, 0, 0);
TP.resolveCollision(mockWorld, colPos, 1.05, 3.6, colVel);
assert(colPos.x >= 14.04, 'solid cylinder collider must push actor outside radius + actorRadius');
assert.strictEqual(colVel.x, 0, 'inward normal velocity must be cancelled on collision');

// PlayerController.updatePhysics clamps Nimbus above ground and inside playableRadius
G.Views.WorldView = Object.assign(mockWorld, {
  getGroundHeight: (x, z, y) => TP.getGroundHeight(mockWorld, x, z, y),
  getTerrainNormal: (x, z, t) => TP.getTerrainNormal(mockWorld, x, z, t),
  resolveCollision: (p, r, h, v) => TP.resolveCollision(mockWorld, p, r, h, v)
});
G.Models.PlayerModel.isNimbus = true;
G.Models.PlayerModel.pos.set(1500, 1, 0);
G.Models.PlayerModel.vel.set(0, -30, 0);
G.Controllers.PlayerController.updatePhysics(0.05, 1.0, { moveX: 0, moveZ: 0, inputLen: 0, dirX: 0, dirZ: 0 });
assert(Math.hypot(G.Models.PlayerModel.pos.x, G.Models.PlayerModel.pos.z) <= 1020.01, 'player must stay inside playableRadius');
assert(G.Models.PlayerModel.pos.y >= TP.getGroundHeight(mockWorld, G.Models.PlayerModel.pos.x, G.Models.PlayerModel.pos.z, G.Models.PlayerModel.pos.y) + 2.19, 'Nimbus must clamp above minFloor');

// EnemyController AI: damage drops stolen ball at <= 45 HP and triggers KO_RETREAT at 0 HP
vm.runInContext(fs.readFileSync('src/controllers/EnemyController.js', 'utf8'), sandbox, { filename: 'src/controllers/EnemyController.js' });
const ec = G.Controllers.EnemyController;
ec.group = { visible: true };
ec.stolenBallMesh = { visible: true };
ec.dizzyGroup = { visible: false };
ec._redrawOverheadLabel = () => {};
ec.pos = new sandbox.THREE.Vector3(20, 14, 20);
ec.vel = new sandbox.THREE.Vector3();
ec.hp = 60; ec.maxHp = 100; ec.state = 'ESCAPE'; ec.stolenBallId = 4;
let recoveredId = null, defeated = false;
ec.damage(20, { x: 1, z: 0 }, { isHeavy: false, isBeam: false, onBallRecovered: (id) => { recoveredId = id; }, onDefeated: () => { defeated = true; } });
assert.strictEqual(recoveredId, 4, 'dropping Praroro to <= 45 HP must release stolen Dragon Ball');
assert.strictEqual(ec.stolenBallId, null);
ec.damage(50, { x: 1, z: 0 }, { isHeavy: true, isBeam: false, onDefeated: () => { defeated = true; } });
assert.strictEqual(ec.state, 'KO_RETREAT');
assert.strictEqual(defeated, true);

// GuardianController: Perfect Parry reflects Drone projectile back at owner & pauses in cutscenes
vm.runInContext(fs.readFileSync('src/controllers/GuardianController.js', 'utf8'), sandbox, { filename: 'src/controllers/GuardianController.js' });
const grd = G.Controllers.GuardianController;
const fakeOwner = { alive: true, pos: new sandbox.THREE.Vector3(20, 14, 0) };
const proj = { mesh: { position: new sandbox.THREE.Vector3(0, 15.9, 0) }, vel: new sandbox.THREE.Vector3(-20, 0, 0), life: 2.0, owner: fakeOwner, reflected: false };
grd.units = []; grd.projectiles = [proj]; grd.scene = { remove() {} };
G.Models.PlayerModel.pos.set(0, 14, 0);
G.Models.PlayerModel.perfectParryTimer = 0.2;
let parried = false;
// Must pause during cutscene
grd.update(0.016, 1.0, { player: G.Models.PlayerModel, worldBuilder: mockWorld, gameStarted: true, shenronActive: true, onParrySuccess: () => { parried = true; } });
assert.strictEqual(proj.reflected, false, 'projectiles must pause during cutscenes');
// Active gameplay reflects projectile on Perfect Parry
grd.update(0.016, 1.0, { player: G.Models.PlayerModel, worldBuilder: mockWorld, gameStarted: true, shenronActive: false, onParrySuccess: () => { parried = true; } });
assert.strictEqual(proj.reflected, true, 'Perfect Parry must reflect Guardian laser');
assert(proj.vel.x > 0, 'reflected laser velocity must reverse direction');
assert.strictEqual(parried, true);

// No legacy bare window globals leaked & zero Prabowo strings remain
assert.strictEqual(sandbox.Sound, undefined, 'window.Sound legacy global must not leak');
assert.strictEqual(sandbox.EnemySystem, undefined, 'window.EnemySystem legacy global must not leak');
assert(!/prabowo/i.test(html), 'index.html must not contain Prabowo');

// 9. AAA Adventure Pillars 1-4 self-checks: BP/Discovery, Day-Night, Fish+Campfire,
//    RPG Story Choices, 3 Mentor Quests, Senzu, Praroro Evolution, Sky Ring Time-Trial & RR Drop
vm.runInContext(fs.readFileSync('src/models/AdventureModel.js', 'utf8'), sandbox, { filename: 'src/models/AdventureModel.js' });
vm.runInContext(fs.readFileSync('src/controllers/AdventureController.js', 'utf8'), sandbox, { filename: 'src/controllers/AdventureController.js' });
const adv = G.Models.AdventureModel;
const advCtrl = G.Controllers.AdventureController;
const save = G.Models.SaveModel;
G.Views.AudioView.playDiscoveryFanfare = () => {};
G.Views.AudioView.playCookSizzle = () => {};
G.Views.AudioView.playSenzuCrunch = () => {};
G.Views.AudioView.playQuestAccept = () => {};
G.Views.AudioView.playQuestComplete = () => {};
G.Views.AudioView.playRadarPulseScan = () => {};
G.Views.AudioView.playOssu = () => {};
G.Views.VfxView.spawnExplosionBlast = () => {};
G.Views.VfxView.spawnDamagePopup = () => {};

// 9a. Day-Night phase helpers & Campfire rest cycle
adv.timeOfDay = 12.0;
assert.strictEqual(adv.getTimePhase(), 'Siang');
assert.strictEqual(adv.getNightFactor(), 0);
advCtrl.restAtCampfire();
assert.strictEqual(adv.getTimePhase(), 'Senja');
assert(adv.getSunsetFactor() > 0.5);
advCtrl.restAtCampfire();
assert.strictEqual(adv.getTimePhase(), 'Malam');
assert.strictEqual(adv.getNightFactor(), 1.0);
advCtrl.restAtCampfire();
assert.strictEqual(adv.getTimePhase(), 'Pagi');

// 9b. Landmark Discovery (first-time only + BP reward)
G.Views.WorldView.landmarks = [{ name: 'Rumah Gunung Paozu', icon: '🏠', x: -28, z: 48 }];
G.Views.WorldView.jumpingFish = [{ visible: true, position: new sandbox.THREE.Vector3(-62, 2, 22) }];
G.Views.WorldView.getRenderedTerrainHeight = () => 14;
G.Views.WorldView.showRrDrop = () => {};
G.Views.WorldView.hideRrDrop = () => {};
G.Views.WorldView.setTrialTargetRing = () => {};
G.Models.PlayerModel.pos.set(-28, 14, 48);
G.Models.GameStateModel.started = true;
G.Models.GameStateModel.shenron.active = false;
const bpBeforeDisc = save.data.bp;
advCtrl.update(0.1, 1.0);
assert(save.data.discoveredLandmarks.includes('Rumah Gunung Paozu'), 'first visit must discover landmark');
assert.strictEqual(save.data.bp, bpBeforeDisc + 45, 'landmark discovery must grant +45 BP once');
advCtrl.update(0.1, 2.0);
assert.strictEqual(save.data.bp, bpBeforeDisc + 45, 're-entering landmark must not double-grant BP');

// 9c. Fish catch + Campfire cook -> Food Buff + speed/damage multiplier
assert.strictEqual(advCtrl.catchFish(0), true);
assert.strictEqual(save.data.fishCount, 1);
assert.strictEqual(advCtrl.cookFishAtCampfire(), true);
assert.strictEqual(save.data.fishCount, 0);
assert(adv.foodBuffTimer > 80, 'cooking fish must activate 90s food buff');
assert(adv.getSpeedMultiplier() > 1.2 && adv.getDamageMultiplier() > 1.15);

// 9d. RPG Story Choice is idempotent & grants permanent upgrade
const bpBeforeChoice = save.data.bp;
assert.strictEqual(advCtrl.applyStoryChoice(4, 'A'), true);
assert.strictEqual(save.data.storyChoices[4], 'A');
assert.strictEqual(save.data.bp, bpBeforeChoice + 40);
assert.strictEqual(advCtrl.applyStoryChoice(4, 'B'), false, 'story choice must not be re-claimed');

// 9e. Mentor Quest (Roshi Trial -> 4 destructibles -> permanent Kame charge -20%)
adv.activeQuest = { id: 'roshi_trial', progress: 0, goal: 4, timer: 60, timeLimit: 60 };
for (let i = 0; i < 4; i++) advCtrl.onDestructibleShattered({ type: 'boulder' });
assert(adv.hasCompletedQuest('roshi_trial'), '4 shattered objects must complete Roshi trial');
assert.strictEqual(adv.getKameChargeMultiplier(), 0.80, 'completed Roshi trial must reduce Kame charge time by 20%');

// 9f. Senzu consumption restores 100% HP/Ki & decrements stock
save.addSenzu(2);
const senzuBefore = save.data.senzuCount;
G.Models.PlayerModel.hp = 20;
G.Models.GameStateModel.ki = 10;
assert.strictEqual(advCtrl.useSenzu(), true);
assert.strictEqual(G.Models.PlayerModel.hp, G.Models.PlayerModel.maxHp);
assert.strictEqual(G.Models.GameStateModel.ki, 100);
assert.strictEqual(save.data.senzuCount, senzuBefore - 1);

// 9g. Praroro Evolution scales level & maxHp on defeat
assert.strictEqual(adv.getPraroroLevel(), 1);
advCtrl.onPraroroDefeated();
assert.strictEqual(adv.getPraroroLevel(), 2, 'defeating Praroro must evolve him to Lv.2');
assert.strictEqual(G.Controllers.EnemyController.maxHp, 130, 'Praroro Lv.2 must have 130 maxHp');

// 9h. Sky Ring Time-Trial awards Gold medal & saves best time
G.Models.PlayerModel.isNimbus = true;
advCtrl.onSkyRingPassed(0);
assert(adv.activeTrial && adv.activeTrial.routeId === 'kame_valley', 'passing ring 0 on Nimbus must start Kame Valley Time-Trial');
adv.activeTrial.elapsed = 11.2;
advCtrl.onSkyRingPassed(1);
advCtrl.onSkyRingPassed(2);
assert.strictEqual(adv.activeTrial, null, 'passing final ring must complete Time-Trial');
assert.strictEqual(save.data.trialMedals.kame_valley.medal, 'gold');

// 9i. Red Ribbon Supply Drop hit awards Senzu + BP & clears event
adv.rrEvent = { active: true, x: 50, y: 14, z: 50, region: 'Padang Timur', timer: 60, cooldown: 0 };
const senzuPreDrop = save.data.senzuCount;
assert.strictEqual(advCtrl.checkRrDropHit(new sandbox.THREE.Vector3(52, 14, 50), 6.5), true);
assert.strictEqual(adv.rrEvent.active, false);
assert.strictEqual(save.data.senzuCount, senzuPreDrop + 1);

// 9j. Adventure Journal & Campfire modals pause cutscenes safely
advCtrl.openJournal();
assert.strictEqual(G.Models.GameStateModel.isCutsceneActive(), true, 'Journal modal must pause combat');
advCtrl.closeJournal();
assert.strictEqual(G.Models.GameStateModel.isCutsceneActive(), false);

// 10. Expanded 4400m World & 7 Interactive Side Story Characters (1★-7★)
const worldSrc = fs.readFileSync('src/views/WorldView.js', 'utf8');
assert(worldSrc.includes('worldSize: 4400') && worldSrc.includes('playableRadius: 1650'), 'WorldView must be expanded to 4400m / 1650m playableRadius');
assert(worldSrc.includes('Gurun Diablo') && worldSrc.includes('Gunung Api Frypan') && worldSrc.includes('Lembah Salju Menara Otot'), '3 outer frontier biomes must exist');

// Verify interactive NPC dialogue, unique character gift, first-meet BP, and cutscene pause
const fakeGohan = {
  id: 'gohan', ballId: 4, name: 'Roh Kakek Gohan', shortName: 'KAKEK GOHAN', icon: '👴',
  pos: new sandbox.THREE.Vector3(-32, 14, 56), rewardCooldown: 0, happyTimer: 0,
  giftType: 'gohan_blessing', giftLabel: 'Doa Kakek', greeting: 'Halo Goku!', gokuLine: 'Kakek!', replyLine: 'Semangat!', dialogue: 'Jaga diri!'
};
const bpBeforeMeet = save.data.bp;
const fishBeforeGift = save.data.fishCount;
advCtrl.openNpcDialogue(fakeGohan);
assert.strictEqual(G.Models.GameStateModel.isCutsceneActive(), true, 'NPC dialogue must pause combat');
assert(save.data.metNpcs.includes('gohan'), 'talking to NPC must record metNpcs');
assert.strictEqual(save.data.bp, bpBeforeMeet + 25, 'first meeting with Side Story character must award +25 BP');
assert.strictEqual(advCtrl.claimNpcGift(), true, 'character gift must succeed off cooldown');
assert.strictEqual(save.data.fishCount, fishBeforeGift + 1, 'Grandpa Gohan blessing must grant +1 Paozu Fish');
assert.strictEqual(advCtrl.claimNpcGift(), false, 'character gift must enforce cooldown on repeat');
assert.strictEqual(advCtrl.greetNpcOssu(), true);
advCtrl.closeNpcDialogue();
assert.strictEqual(G.Models.GameStateModel.isCutsceneActive(), false);

// Verify all 7 royalty-free CC0 3D GLB assets & character portraits exist on disk
const npcSrc = fs.readFileSync('src/controllers/NpcController.js', 'utf8');
for (const m of npcSrc.matchAll(/(?:modelUrl|portrait):\s*'([^']+)'/g)) {
  assert(fs.existsSync(m[1]), `Missing NPC 3D/portrait asset on disk: ${m[1]}`);
}

// Verify all 29 Blender-exported 3D GLB assets referenced across World/Enemy/Guardian/NPC/Shenlong exist & have valid glTF binary header
const blenderSources = [
  'src/views/WorldView.js',
  'src/controllers/EnemyController.js',
  'src/controllers/GuardianController.js',
  'src/controllers/NpcController.js',
  'src/views/ShenlongView.js'
];
const blenderGlbs = new Set();
for (const file of blenderSources) {
  const src = fs.readFileSync(file, 'utf8');
  for (const m of src.matchAll(/'(assets\/models\/blender\/[^']+\.glb)'/g)) {
    blenderGlbs.add(m[1]);
  }
}
assert.strictEqual(blenderGlbs.size, 32, `Expected 32 Blender GLB assets referenced, found ${blenderGlbs.size}`);
for (const glbPath of blenderGlbs) {
  assert(fs.existsSync(glbPath), `Missing Blender 3D GLB asset on disk: ${glbPath}`);
  const hdr = Buffer.alloc(4);
  const fd = fs.openSync(glbPath, 'r');
  fs.readSync(fd, hdr, 0, 4, 0);
  fs.closeSync(fd);
  assert.strictEqual(hdr.toString('ascii'), 'glTF', `Invalid GLB magic header in ${glbPath}`);
}
assert(fs.existsSync('assets/models/blender_assets_data.js'), 'Missing offline file:// Blender GLB bundle');

console.log('ALL LAYOUT, COMBAT, AUDIO, STORY, NPC, PHYSICS, AI, PARRY, SHENLONG, AAA ADVENTURE & 7-CAST SELF-CHECKS PASSED!');

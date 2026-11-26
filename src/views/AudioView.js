/* =====================================================================
   LUXURIOUS DRAGON BALL OPEN WORLD AUDIO ENGINE
   - Canyon Convolution Reverb + Stereo Delay + Master Mastering Bus
   - Multi-Formant Vocal Synthesizer for Kid Goku ("KAMEHAMEHA!" & "OSSU!")
   - Majestic Adaptive Adventure BGM (Explore / Nimbus Flight / Shenron)
   - Grand Cinematic Sound Effects (Dragon Balls, Shenron Roar, Impacts)
   ===================================================================== */
(function (global) {
  'use strict';

  const S = {
    ctx: null,
    master: null,
    sfxBus: null,
    bgmBus: null,
    reverbNode: null,
    reverbSend: null,
    delaySend: null,
    compressor: null,
    noiseBuffer: null,
    vocalClipCurve: null,
    ambience: null,
    muted: false,
    bgmMode: 'explore', // 'explore' | 'nimbus' | 'shenron' | 'none'
    bgmTimer: null,
    bgmStep: 0,
    nextNoteTime: 0,
    customKameBuffer: null,
    customKameName: '',
    customKameStartSec: 0,
    customKameEndSec: 0,
    customKameBlastSec: 1.44,
    customKameSyllablesMs: null,
    customKameClimaxMs: 0,
    _prefetchedKameBuf: null,
    _prefetchedKameLabel: '',
    _kamePrefetchPromise: null,
    _kameProbeDone: false,

    customOssuBuffer: null,
    customOssuName: '',
    _prefetchedOssuBuf: null,
    _prefetchedOssuLabel: '',
    _ossuPrefetchPromise: null,
    _ossuLoadPromise: null,
    _ossuProbeDone: false,

    _b64ToArrayBuffer(dataUrlOrB64) {
      const b64 = dataUrlOrB64.includes(',') ? dataUrlOrB64.split(',')[1] : dataUrlOrB64;
      const bin = atob(b64);
      const len = bin.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
      return bytes.buffer;
    },

    async _prefetchFirstMatch(candidates) {
      if (typeof location === 'undefined' || (location.protocol !== 'http:' && location.protocol !== 'https:')) {
        return null;
      }
      for (const fname of candidates) {
        try {
          const resp = await fetch(encodeURI(fname));
          if (resp.ok) {
            return { buf: await resp.arrayBuffer(), label: fname.split('/').pop() };
          }
        } catch (e) {}
      }
      return null;
    },

    prefetchProjectKame() {
      if (this._kamePrefetchPromise) return this._kamePrefetchPromise;
      this._kamePrefetchPromise = this._prefetchFirstMatch([
        'assets/audio/Kamehameha Sound Effects.mp3',
        'assets/audio/kamehameha.mp3',
        'assets/audio/kamehameha.wav',
        'assets/audio/kamehameha.ogg',
        'kamehameha.mp3',
        'kamehameha.wav',
        'kamehameha.ogg'
      ]).then(hit => {
        if (hit) {
          this._prefetchedKameBuf = hit.buf;
          this._prefetchedKameLabel = hit.label;
          return hit.label;
        }
        return null;
      });
      return this._kamePrefetchPromise;
    },

    prefetchProjectOssu() {
      if (this._ossuPrefetchPromise) return this._ossuPrefetchPromise;
      this._ossuPrefetchPromise = this._prefetchFirstMatch([
        'assets/audio/Ossu Ora Goku.wav',
        'assets/audio/ossu.mp3',
        'assets/audio/ossu.wav',
        'assets/audio/ossu.ogg'
      ]).then(hit => {
        if (hit) {
          this._prefetchedOssuBuf = hit.buf;
          this._prefetchedOssuLabel = hit.label;
          return hit.label;
        }
        return null;
      });
      return this._ossuPrefetchPromise;
    },

    init() {
      if (!this.ctx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;

        this.ctx = new AudioContext();

        // Master Compressor & Warm Limiter
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 16;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.003;
        this.compressor.release.value = 0.22;

        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.85;
        this.master.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);

        // Separate SFX & BGM Buses
        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = 0.92;
        this.sfxBus.connect(this.master);

        // Route ZzFX through the same AudioContext & mastered SFX bus
        if (typeof ZZFX !== 'undefined') {
          ZZFX.audioContext = this.ctx;
          ZZFX.destination = this.sfxBus;
        }

        this.bgmBus = this.ctx.createGain();
        this.bgmBus.gain.value = 0.34;
        this.bgmBus.connect(this.master);

        // Build Noise Buffer (2.5s pink-tinted noise)
        const length = Math.floor(this.ctx.sampleRate * 2.5);
        this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.0990460;
          b1 = 0.96300 * b1 + white * 0.2965164;
          b2 = 0.57000 * b2 + white * 1.0526913;
          data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.14;
        }

        // Warm Vocal Grit WaveShaper Curve
        const samples = 512;
        this.vocalClipCurve = new Float32Array(samples);
        for (let i = 0; i < samples; i++) {
          const x = (i * 2) / samples - 1;
          this.vocalClipCurve[i] = Math.tanh(x * 2.4);
        }

        // Studio Canyon Convolution Reverb
        this.reverbNode = this.ctx.createConvolver();
        this.reverbNode.buffer = this._createCanyonImpulse(2.6, 2.8);

        const reverbOut = this.ctx.createGain();
        reverbOut.gain.value = 0.55;
        this.reverbNode.connect(reverbOut);
        reverbOut.connect(this.master);

        this.reverbSend = this.ctx.createGain();
        this.reverbSend.gain.value = 0.52;
        this.reverbSend.connect(this.reverbNode);

        // Stereo Valley Echo Delay (great for Kamehameha shout & Dragon Radar)
        const delayL = this.ctx.createDelay(1.0);
        const delayR = this.ctx.createDelay(1.0);
        delayL.delayTime.value = 0.24;
        delayR.delayTime.value = 0.36;

        const fbL = this.ctx.createGain();
        const fbR = this.ctx.createGain();
        fbL.gain.value = 0.26;
        fbR.gain.value = 0.24;

        const echoFilter = this.ctx.createBiquadFilter();
        echoFilter.type = 'lowpass';
        echoFilter.frequency.value = 2200;

        delayL.connect(fbL);
        fbL.connect(delayR);
        delayR.connect(fbR);
        fbR.connect(echoFilter);
        echoFilter.connect(delayL);

        const delayOut = this.ctx.createGain();
        delayOut.gain.value = 0.32;
        delayL.connect(delayOut);
        delayR.connect(delayOut);
        delayOut.connect(this.reverbNode);
        delayOut.connect(this.master);

        this.delaySend = this.ctx.createGain();
        this.delaySend.gain.value = 0.45;
        this.delaySend.connect(delayL);

        this._startAmbience();
        this._startBgmScheduler();
        this._autoLoadCustomKame();
        this._ossuLoadPromise = this._autoLoadOssu();
      }

      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    },

    _analyzeCustomKameCues(audioBuf, label = '') {
      const ch = audioBuf.getChannelData(0);
      const sr = audioBuf.sampleRate;
      const win = Math.max(1, Math.floor(sr * 0.04));
      const step = Math.max(1, Math.floor(sr * 0.02));
      const alphaLP = 1 - Math.exp(-2 * Math.PI * 180 / sr);
      let lp = 0;

      const bins = [];
      let maxRms = 0;
      let maxLow = 0;
      for (let i = 0; i + win <= ch.length; i += step) {
        let sumSq = 0;
        let lowSq = 0;
        for (let j = 0; j < win; j++) {
          const x = ch[i + j];
          lp += alphaLP * (x - lp);
          sumSq += x * x;
          lowSq += lp * lp;
        }
        const rms = Math.sqrt(sumSq / win);
        const low = Math.sqrt(lowSq / win);
        if (rms > maxRms) maxRms = rms;
        if (low > maxLow) maxLow = low;
        bins.push({ t: i / sr, rms, low });
      }

      const startThresh = Math.max(0.012, maxRms * 0.14);
      const endThresh = Math.max(0.010, maxRms * 0.12);
      let startSec = 0;
      for (let i = 0; i < bins.length; i++) {
        if (bins[i].rms >= startThresh) {
          startSec = Math.max(0, bins[i].t - 0.025);
          break;
        }
      }
      let endSec = audioBuf.duration;
      for (let i = bins.length - 1; i >= 0; i--) {
        if (bins[i].rms >= endThresh) {
          endSec = Math.min(audioBuf.duration, bins[i].t + 0.05);
          break;
        }
      }

      // Exact waveform-calibrated cue map for bundled "Kamehameha Sound Effects.mp3" (7.15s)
      if (/kamehameha sound effects/i.test(label) && Math.abs(audioBuf.duration - 7.15) < 0.35) {
        return {
          startSec: 0.88,
          blastSec: 4.38,
          endSec: Math.min(audioBuf.duration, 7.08),
          syllablesMs: [970, 1320, 1970, 2720],
          climaxMs: 1120
        };
      }

      // Generic surge + sub-bass blast detector for user-imported clips
      const minBlast = Math.min(endSec - 0.5, startSec + 0.55);
      const maxBlast = Math.max(minBlast + 0.2, startSec + (endSec - startSec) * 0.78);
      let bestBlast = (startSec + endSec) * 0.52;
      let bestScore = -1;
      for (let i = 2; i < bins.length; i++) {
        const b = bins[i];
        if (b.t < minBlast || b.t > maxBlast) continue;
        const prev = bins[Math.max(0, i - 3)];
        const rmsJump = Math.max(0, b.rms - prev.rms) / (maxRms || 1);
        const lowJump = Math.max(0, b.low - prev.low) / (maxLow || 1);
        const score = 0.40 * (b.rms / (maxRms || 1)) + 0.30 * (b.low / (maxLow || 1)) + 0.30 * (rmsJump + lowJump);
        if (score > bestScore) {
          bestScore = score;
          bestBlast = b.t;
        }
      }

      return {
        startSec,
        blastSec: Math.min(Math.max(startSec + 0.45, bestBlast), Math.max(startSec + 0.65, endSec - 0.45)),
        endSec,
        syllablesMs: null,
        climaxMs: Math.round(Math.max(0.8, endSec - bestBlast) * 420)
      };
    },

    async loadCustomKameFromArrayBuffer(arrayBuf, label = 'Custom Audio') {
      this.init();
      if (!this.ctx) return null;
      const decoded = await this.ctx.decodeAudioData(arrayBuf.slice(0));
      const cues = this._analyzeCustomKameCues(decoded, label);
      this.customKameBuffer = decoded;
      this.customKameName = label;
      this.customKameStartSec = cues.startSec;
      this.customKameEndSec = cues.endSec;
      this.customKameBlastSec = cues.blastSec;
      this.customKameSyllablesMs = cues.syllablesMs;
      this.customKameClimaxMs = cues.climaxMs;
      return {
        duration: Math.max(0.5, cues.endSec - cues.startSec),
        rawDuration: decoded.duration,
        startSec: cues.startSec,
        blastSec: cues.blastSec,
        chargeSec: cues.blastSec - cues.startSec,
        endSec: cues.endSec,
        name: label
      };
    },

    async _autoLoadCustomKame() {
      if (this._kameProbeDone) return;
      this._kameProbeDone = true;

      // 1. Embedded bundle (already loaded via assets/audio/kamehameha_sfx_data.js; avoids duplicate HTTP fetch)
      try {
        if (typeof window !== 'undefined' && window.PROJECT_KAME_AUDIO_B64) {
          const buf = this._b64ToArrayBuffer(window.PROJECT_KAME_AUDIO_B64);
          await this.loadCustomKameFromArrayBuffer(buf, window.PROJECT_KAME_AUDIO_NAME || 'Kamehameha Sound Effects.mp3');
          return;
        }
      } catch (e) {}

      // 3. Built-in project sound folder over HTTP fallback (supports spaces via encodeURI)
      if (typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:')) {
        try {
          await this.prefetchProjectKame();
          if (this._prefetchedKameBuf) {
            await this.loadCustomKameFromArrayBuffer(this._prefetchedKameBuf, this._prefetchedKameLabel || 'Kamehameha Sound Effects.mp3');
          }
        } catch (e) {}
      }
    },

    async _autoLoadOssu() {
      if (this._ossuProbeDone) return this.customOssuBuffer;
      this._ossuProbeDone = true;

      // 1. Embedded bundle (already loaded via assets/audio/ossu_sfx_data.js; avoids duplicate HTTP fetch)
      try {
        if (typeof window !== 'undefined' && window.PROJECT_OSSU_AUDIO_B64 && this.ctx) {
          const buf = this._b64ToArrayBuffer(window.PROJECT_OSSU_AUDIO_B64);
          this.customOssuBuffer = await this.ctx.decodeAudioData(buf);
          this.customOssuName = window.PROJECT_OSSU_AUDIO_NAME || 'Ossu Ora Goku.wav';
          return this.customOssuBuffer;
        }
      } catch (e) {}

      // 2. Project sound folder over HTTP fallback (supports spaces via encodeURI)
      if (typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:')) {
        try {
          await this.prefetchProjectOssu();
          if (this._prefetchedOssuBuf && this.ctx) {
            this.customOssuBuffer = await this.ctx.decodeAudioData(this._prefetchedOssuBuf.slice(0));
            this.customOssuName = this._prefetchedOssuLabel || 'Ossu Ora Goku.wav';
            return this.customOssuBuffer;
          }
        } catch (e) {}
      }
      return null;
    },

    _duckBgm(startTime, holdDur, floorGain = 0.16) {
      if (!this.bgmBus) return;
      this.bgmBus.gain.cancelScheduledValues(startTime);
      this.bgmBus.gain.setValueAtTime(this.bgmBus.gain.value, startTime);
      this.bgmBus.gain.linearRampToValueAtTime(floorGain, startTime + 0.14);
      this.bgmBus.gain.setValueAtTime(floorGain, startTime + Math.max(0.2, holdDur - 0.35));
      this.bgmBus.gain.linearRampToValueAtTime(0.34, startTime + holdDur + 0.32);
    },

    _createCanyonImpulse(seconds, decay) {
      const rate = this.ctx.sampleRate;
      const len = Math.floor(rate * seconds);
      const impulse = this.ctx.createBuffer(2, len, rate);
      for (let ch = 0; ch < 2; ch++) {
        const buf = impulse.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const t = i / len;
          const env = Math.pow(1 - t, decay);
          const raw = (Math.random() * 2 - 1) * env;
          // Warm damped low-pass tail
          lp = lp * 0.58 + raw * 0.42;
          buf[i] = lp;
        }
        // Subtle early mountain reflections
        [0.028, 0.062, 0.115, 0.185].forEach((tapSec, idx) => {
          const pos = Math.floor((tapSec + ch * 0.009) * rate);
          if (pos < len) buf[pos] += (0.35 / (idx + 1));
        });
      }
      return impulse;
    },

    toggleMute() {
      this.init();
      this.muted = !this.muted;
      if (this.ctx && this.master) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.05);
      }
      return this.muted;
    },

    setBgmMode(mode) {
      if (this.bgmMode === mode) return;
      this.bgmMode = mode;
      this.bgmStep = 0;
    },

    _connectSfx(node, wetReverb = 0.35, wetDelay = 0.0) {
      node.connect(this.sfxBus);
      if (wetReverb > 0 && this.reverbSend) {
        const g = this.ctx.createGain();
        g.gain.value = wetReverb;
        node.connect(g);
        g.connect(this.reverbSend);
      }
      if (wetDelay > 0 && this.delaySend) {
        const d = this.ctx.createGain();
        d.gain.value = wetDelay;
        node.connect(d);
        d.connect(this.delaySend);
      }
    },

    _tone(freq, endFreq, duration, volume, type = 'sine', delay = 0, wet = 0.3, bus = null) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(15, freq), now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(15, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), now + Math.min(0.015, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      if (bus) {
        gain.connect(bus);
        if (wet > 0 && this.reverbSend) {
          const w = this.ctx.createGain();
          w.gain.value = wet;
          gain.connect(w);
          w.connect(this.reverbSend);
        }
      } else {
        this._connectSfx(gain, wet, 0);
      }
      osc.start(now);
      osc.stop(now + duration + 0.04);
    },

    _noise(duration, volume, freqStart, freqEnd, type = 'bandpass', delay = 0, q = 0.9, wet = 0.35) {
      if (!this.ctx || !this.noiseBuffer) return;
      const now = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = 0.9 + Math.random() * 0.2;
      filter.type = type;
      filter.Q.value = q;
      filter.frequency.setValueAtTime(Math.max(40, freqStart), now);
      if (freqEnd && freqEnd !== freqStart) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), now + Math.min(0.02, duration * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      this._connectSfx(gain, wet, 0);
      src.start(now, Math.random() * 1.2);
      src.stop(now + duration + 0.04);
    },

    /* =================================================================
       CONTINUOUS AMBIENCE (Wind, Nimbus Hum, Water Rush)
       ================================================================= */
    _startAmbience() {
      if (!this.ctx || !this.noiseBuffer || this.ambience) return;
      const makeLoop = (filterType, frequency, q = 0.8) => {
        const src = this.ctx.createBufferSource();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        src.buffer = this.noiseBuffer;
        src.loop = true;
        filter.type = filterType;
        filter.frequency.value = frequency;
        filter.Q.value = q;
        gain.gain.value = 0.0001;
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxBus);
        src.start();
        return { src, filter, gain };
      };
      this.ambience = {
        wind: makeLoop('bandpass', 620, 0.7),
        nimbus: makeLoop('lowpass', 420, 1.1)
      };
    },

    update(speed, isNimbus, isBoosting, altitude) {
      if (!this.ctx || !this.ambience) return;
      const now = this.ctx.currentTime;
      const movement = Math.min(1, Math.max(0, speed / 95));
      const windGain = 0.012 + movement * movement * 0.16 + Math.min(altitude / 550, 0.05);
      this.ambience.wind.gain.gain.setTargetAtTime(windGain, now, 0.14);
      this.ambience.wind.filter.frequency.setTargetAtTime(420 + movement * 2200 + Math.min(altitude * 2, 400), now, 0.18);
      this.ambience.nimbus.gain.gain.setTargetAtTime(isNimbus ? (isBoosting ? 0.14 : 0.075) : 0.0001, now, 0.1);
      this.ambience.nimbus.filter.frequency.setTargetAtTime(isBoosting ? 980 : 480, now, 0.12);
    },

    /* =================================================================
       PROCEDURAL ANIME ADVENTURE BGM SCHEDULER
       ================================================================= */
    _startBgmScheduler() {
      if (this.bgmTimer) return;
      this.nextNoteTime = this.ctx.currentTime + 0.15;
      this.bgmTimer = setInterval(() => this._scheduleBgm(), 100);
    },

    _scheduleBgm() {
      if (!this.ctx || this.bgmMode === 'none') return;
      // Prevent burst of hundreds of stacked oscillators after background tab resume
      if (this.nextNoteTime < this.ctx.currentTime - 0.5) {
        this.nextNoteTime = this.ctx.currentTime + 0.05;
      }
      const tempo = this.bgmMode === 'nimbus' ? 136 : (this.bgmMode === 'shenron' ? 84 : 104);
      const stepDur = (60 / tempo) / 2; // eighth notes

      while (this.nextNoteTime < this.ctx.currentTime + 0.25) {
        this._triggerBgmStep(this.bgmStep, this.nextNoteTime, stepDur);
        this.nextNoteTime += stepDur;
        this.bgmStep = (this.bgmStep + 1) % 32;
      }
    },

    _triggerBgmStep(step, t, stepDur) {
      const m = this.bgmMode;

      if (m === 'explore') {
        // Uplifting D Major Pentatonic Dragon Ball adventure motif
        // D4=293.66, E4=329.63, F#4=369.99, A4=440, B4=493.88, D5=587.33, E5=659.25, F#5=739.99, A5=880
        const melody = [
          587.33, 0, 659.25, 739.99, 880, 0, 739.99, 659.25,
          587.33, 0, 440, 493.88, 587.33, 0, 0, 0,
          739.99, 0, 880, 987.77, 880, 0, 739.99, 587.33,
          659.25, 0, 587.33, 493.88, 440, 0, 0, 0
        ];
        const bass = [
          146.83, 0, 0, 0, 220, 0, 0, 0,
          196.00, 0, 0, 0, 146.83, 0, 220, 0,
          123.47, 0, 0, 0, 164.81, 0, 0, 0,
          196.00, 0, 220, 0, 146.83, 0, 0, 0
        ];
        if (melody[step]) this._playBgmFlute(melody[step], t, stepDur * 1.8, 0.11);
        if (bass[step]) this._playBgmPluck(bass[step], t, stepDur * 3.2, 0.15);
        if (step % 4 === 0) {
          const arp = [293.66, 369.99, 440, 587.33][(step / 4) % 4];
          this._playBgmPluck(arp, t, stepDur * 1.8, 0.06);
        }
      } else if (m === 'nimbus') {
        // Soaring high-altitude flying hero theme
        const lead = [
          587.33, 0, 880, 0, 739.99, 659.25, 587.33, 659.25,
          739.99, 0, 987.77, 0, 880, 0, 739.99, 0,
          659.25, 739.99, 880, 1174.66, 987.77, 0, 880, 739.99,
          659.25, 0, 739.99, 880, 587.33, 0, 0, 0
        ];
        const bass = [
          146.83, 146.83, 220, 146.83, 196, 196, 220, 196,
          123.47, 123.47, 185, 123.47, 164.81, 164.81, 220, 164.81,
          196, 196, 293.66, 196, 220, 220, 329.63, 220,
          146.83, 220, 293.66, 220, 146.83, 0, 220, 0
        ];
        if (lead[step]) this._playBgmBrass(lead[step], t, stepDur * 1.65, 0.095);
        if (bass[step]) this._playBgmPluck(bass[step], t, stepDur * 1.1, 0.14);
      } else if (m === 'shenron') {
        // Dramatic Epic Dragon God Orchestral Score (D Harmonic Minor / Phrygian)
        // 1. Imperial low brass + choir progression: Dm -> Eb -> Gm/Bb -> A7(b9)
        const chords = {
          0:  [73.42, 146.83, 220.00, 349.23],   // Dm
          8:  [77.78, 155.56, 233.08, 392.00],   // Eb maj7
          16: [98.00, 146.83, 233.08, 293.66],   // Gm
          24: [55.00, 110.00, 164.81, 277.18]    // A7 tension -> resolves back to Dm
        };
        if (chords[step]) {
          const [sub, root, fifth, top] = chords[step];
          this._playBgmBrass(sub, t, stepDur * 7.6, 0.16);
          this._playBgmBrass(root, t, stepDur * 7.6, 0.13);
          this._playBgmBrass(fifth, t, stepDur * 7.2, 0.09);
          this._playBgmChoir(top, t, stepDur * 7.8, 0.10);
          this._playBgmChoir(top * 1.5, t, stepDur * 7.5, 0.055);
        }

        // 2. Solemn heroic Shenlong brass/flute lead melody
        const lead = [
          587.33, 0, 0, 698.46, 659.25, 0, 554.37, 0,
          587.33, 0, 466.16, 0, 440.00, 0, 0, 0,
          587.33, 0, 698.46, 783.99, 698.46, 0, 659.25, 587.33,
          554.37, 0, 0, 440.00, 554.37, 0, 659.25, 0
        ];
        if (lead[step]) {
          this._playBgmBrass(lead[step], t, stepDur * 2.1, 0.085);
          this._playBgmChoir(lead[step], t, stepDur * 2.6, 0.065);
        }

        // 3. Driving cinematic string/harp ostinato pulse
        const ost = [293.66, 349.23, 440.00, 349.23, 311.13, 392.00, 466.16, 392.00];
        if (step % 2 === 0) {
          const idx = (step < 16 ? 0 : 4) + ((step / 2) % 4);
          this._playBgmPluck(ost[idx], t, stepDur * 1.4, 0.085);
        }

        // 4. Thunderous war-taiko & crescendo timpani fills
        const taikoHits = new Set([0, 6, 8, 14, 16, 22, 24, 28, 30, 31]);
        if (taikoHits.has(step)) {
          const accent = (step % 8 === 0) ? 0.30 : (step >= 28 ? 0.24 : 0.18);
          this._playBgmTaiko(t, accent);
        }
      }
    },

    _playBgmFlute(freq, t, dur, vol) {
      const osc = this.ctx.createOscillator();
      const vib = this.ctx.createOscillator();
      const vibGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 0.98, t);
      osc.frequency.exponentialRampToValueAtTime(freq, t + 0.04);

      vib.frequency.value = 5.2;
      vibGain.gain.value = freq * 0.012;
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);

      filter.type = 'lowpass';
      filter.frequency.value = 2600;

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmBus);
      if (this.reverbSend) {
        const w = this.ctx.createGain();
        w.gain.value = 0.28;
        gain.connect(w);
        w.connect(this.reverbSend);
      }
      osc.start(t);
      vib.start(t);
      osc.stop(t + dur + 0.03);
      vib.stop(t + dur + 0.03);
    },

    _playBgmPluck(freq, t, dur, vol) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 4.5, t);
      filter.frequency.exponentialRampToValueAtTime(freq * 1.2, t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmBus);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    },

    _playBgmBrass(freq, t, dur, vol) {
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * 1.005, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(400, t);
      filter.frequency.linearRampToValueAtTime(1600, t + Math.min(0.25, dur * 0.4));
      filter.frequency.exponentialRampToValueAtTime(600, t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmBus);
      if (this.reverbSend) {
        const w = this.ctx.createGain();
        w.gain.value = 0.3;
        gain.connect(w);
        w.connect(this.reverbSend);
      }
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + dur + 0.04);
      osc2.stop(t + dur + 0.04);
    },

    _playBgmChoir(freq, t, dur, vol) {
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc1.type = 'triangle';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * 1.004, t);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(680, t);
      filter.frequency.linearRampToValueAtTime(980, t + dur * 0.45);
      filter.frequency.linearRampToValueAtTime(620, t + dur);
      filter.Q.value = 1.6;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.45, dur * 0.28));
      gain.gain.setValueAtTime(vol * 0.85, t + dur * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmBus);
      if (this.reverbSend) {
        const w = this.ctx.createGain();
        w.gain.value = 0.55;
        gain.connect(w);
        w.connect(this.reverbSend);
      }
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + dur + 0.05);
      osc2.stop(t + dur + 0.05);
    },

    _playBgmTaiko(t, vol) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.28);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      osc.connect(gain);
      gain.connect(this.bgmBus);
      if (this.reverbSend) {
        const w = this.ctx.createGain();
        w.gain.value = 0.28;
        gain.connect(w);
        w.connect(this.reverbSend);
      }
      osc.start(t);
      osc.stop(t + 0.38);
    },

    /* =================================================================
       KID GOKU MULTI-FORMANT VOCAL SYNTHESIZER
       "KAAA... MEEE... HAAA... MEEE... HAAAAAAAAA!!!"
       ================================================================= */
    _createVocalUnit(startTime, duration, pitchPoints, formantSchedule, ampPoints, gritAmount = 0.22, vibratoDepth = 11) {
      const ctx = this.ctx;
      const endTime = startTime + duration;

      // Dual glottal oscillators + chest sub-harmonic
      const g1 = ctx.createOscillator();
      const g2 = ctx.createOscillator();
      const sub = ctx.createOscillator();
      g1.type = 'sawtooth';
      g2.type = 'sawtooth';
      sub.type = 'triangle';

      pitchPoints.forEach(([tOff, hz], idx) => {
        const at = startTime + tOff;
        if (idx === 0) {
          g1.frequency.setValueAtTime(hz, at);
          g2.frequency.setValueAtTime(hz * 1.007, at);
          sub.frequency.setValueAtTime(hz * 0.5, at);
        } else {
          g1.frequency.linearRampToValueAtTime(hz, at);
          g2.frequency.linearRampToValueAtTime(hz * 1.007, at);
          sub.frequency.linearRampToValueAtTime(hz * 0.5, at);
        }
      });

      // Expressive anime shout vibrato
      const vibOsc = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vibOsc.frequency.value = 6.4;
      vibGain.gain.setValueAtTime(2, startTime);
      vibGain.gain.linearRampToValueAtTime(vibratoDepth, startTime + duration * 0.45);
      vibOsc.connect(vibGain);
      vibGain.connect(g1.frequency);
      vibGain.connect(g2.frequency);

      // Glottal grit mixer + wave shaper (authentic strained battle scream!)
      const glottalSum = ctx.createGain();
      glottalSum.gain.value = 0.72;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.28;

      g1.connect(glottalSum);
      g2.connect(glottalSum);
      sub.connect(subGain);
      subGain.connect(glottalSum);

      // Breath noise aspirated into vocal tract
      const breathSrc = ctx.createBufferSource();
      breathSrc.buffer = this.noiseBuffer;
      breathSrc.loop = true;
      const breathFilter = ctx.createBiquadFilter();
      breathFilter.type = 'bandpass';
      breathFilter.frequency.value = 1850;
      breathFilter.Q.value = 1.4;
      const breathGain = ctx.createGain();
      breathGain.gain.value = gritAmount;
      breathSrc.connect(breathFilter);
      breathFilter.connect(breathGain);
      breathGain.connect(glottalSum);

      const shaper = ctx.createWaveShaper();
      shaper.curve = this.vocalClipCurve;
      glottalSum.connect(shaper);

      // 3-Formant Vocal Resonator Bank (F1, F2, F3 + Warm Chest Lowpass)
      const f1 = ctx.createBiquadFilter();
      const f2 = ctx.createBiquadFilter();
      const f3 = ctx.createBiquadFilter();
      const chest = ctx.createBiquadFilter();
      f1.type = 'bandpass'; f1.Q.value = 5.5;
      f2.type = 'bandpass'; f2.Q.value = 7.0;
      f3.type = 'bandpass'; f3.Q.value = 9.0;
      chest.type = 'lowpass'; chest.frequency.value = 420;

      formantSchedule.forEach(([tOff, hz1, hz2, hz3], idx) => {
        const at = startTime + tOff;
        if (idx === 0) {
          f1.frequency.setValueAtTime(hz1, at);
          f2.frequency.setValueAtTime(hz2, at);
          f3.frequency.setValueAtTime(hz3, at);
        } else {
          f1.frequency.linearRampToValueAtTime(hz1, at);
          f2.frequency.linearRampToValueAtTime(hz2, at);
          f3.frequency.linearRampToValueAtTime(hz3, at);
        }
      });

      const gF1 = ctx.createGain(); gF1.gain.value = 1.25;
      const gF2 = ctx.createGain(); gF2.gain.value = 0.88;
      const gF3 = ctx.createGain(); gF3.gain.value = 0.48;
      const gChest = ctx.createGain(); gChest.gain.value = 0.35;

      const voiceOut = ctx.createGain();
      ampPoints.forEach(([tOff, vol], idx) => {
        const at = startTime + tOff;
        if (idx === 0) voiceOut.gain.setValueAtTime(Math.max(0.0001, vol), at);
        else voiceOut.gain.linearRampToValueAtTime(Math.max(0.0001, vol), at);
      });

      shaper.connect(f1); f1.connect(gF1); gF1.connect(voiceOut);
      shaper.connect(f2); f2.connect(gF2); gF2.connect(voiceOut);
      shaper.connect(f3); f3.connect(gF3); gF3.connect(voiceOut);
      shaper.connect(chest); chest.connect(gChest); gChest.connect(voiceOut);

      // Strong valley reverb + canyon stereo echo on Goku's scream!
      this._connectSfx(voiceOut, 0.72, 0.35);

      g1.start(startTime);
      g2.start(startTime);
      sub.start(startTime);
      vibOsc.start(startTime);
      breathSrc.start(startTime);

      g1.stop(endTime + 0.05);
      g2.stop(endTime + 0.05);
      sub.stop(endTime + 0.05);
      vibOsc.stop(endTime + 0.05);
      breathSrc.stop(endTime + 0.05);
    },

    playKamehameha(isUltra = false) {
      this.init();
      if (!this.ctx) return { chargeMs: 1440, blastMs: 1450 };
      const t0 = this.ctx.currentTime;

      if (this.customKameBuffer) {
        const buf = this.customKameBuffer;
        const trimStart = Math.min(Math.max(0, this.customKameStartSec || 0), Math.max(0, buf.duration - 1.2));
        const playEnd = Math.min(buf.duration, Math.max(trimStart + 1.0, this.customKameEndSec || buf.duration));
        const totalDur = Math.max(0.6, playEnd - trimStart);
        const blastSec = Math.min(Math.max(trimStart + 0.45, this.customKameBlastSec), playEnd - 0.5);
        const chargeSec = Math.max(0.45, blastSec - trimStart);
        const tailSec = Math.max(1.0, playEnd - blastSec);

        // Cinema-mix ducking of BGM while Goku shouts Kamehameha
        this._duckBgm(t0, totalDur, 0.14);

        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const g = this.ctx.createGain();
        const peakGain = isUltra ? 1.32 : 1.18;
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(peakGain, t0 + 0.02);
        g.gain.setValueAtTime(peakGain, t0 + Math.max(0.04, totalDur - 0.22));
        g.gain.exponentialRampToValueAtTime(0.001, t0 + totalDur);
        src.connect(g);
        this._connectSfx(g, 0.22, 0.05);
        src.start(t0, trimStart, totalDur + 0.02);

        // Synced seismic sub-bass punch right at the blast launch moment
        this._tone(115, 34, 1.05, isUltra ? 0.36 : 0.24, 'sine', chargeSec, 0.24);

        return {
          chargeMs: Math.round(chargeSec * 1000),
          blastMs: Math.round(tailSec * 1000),
          syllablesMs: this.customKameSyllablesMs ? this.customKameSyllablesMs.slice() : null,
          climaxMs: this.customKameClimaxMs || Math.round(tailSec * 420),
          source: 'custom'
        };
      }

      const blastTime = 1.44;
      const pitchShift = isUltra ? 0.92 : 1.0;

      // === PHASE 1: GOKU VOCAL CHARGE "KAAA... MEEE... HAAA... MEEE..." ===
      // Consonants: /k/ plosive, /m/ nasal dip, /h/ fierce breath burst
      this._noise(0.055, 0.24, 2100, 1400, 'bandpass', 0.0, 2.2, 0.45);  // "K"
      this._noise(0.085, 0.20, 1650, 2200, 'bandpass', 0.69, 1.5, 0.45); // "H"
      this._noise(0.110, 0.34, 1500, 2600, 'bandpass', 1.40, 1.2, 0.6);  // "HAAAA!!"

      // Syllables 1..4 ("Kaaa-Meee-Haaa-Meee")
      this._createVocalUnit(
        t0 + 0.02,
        1.37,
        [
          [0.00, 335 * pitchShift],
          [0.14, 395 * pitchShift],
          [0.31, 370 * pitchShift], // dip into M
          [0.42, 410 * pitchShift], // MEEE
          [0.67, 385 * pitchShift],
          [0.74, 435 * pitchShift], // HAAA
          [1.03, 415 * pitchShift],
          [1.12, 475 * pitchShift], // MEEE
          [1.36, 495 * pitchShift]
        ],
        [
          [0.00, 840, 1420, 2900], // /a/ KA
          [0.30, 320, 920, 2200],  // /m/ nasal closure
          [0.39, 500, 2180, 3050], // /e/ ME
          [0.68, 760, 1520, 2900], // /h->a/ HA
          [1.02, 340, 960, 2250],  // /m/
          [1.10, 520, 2240, 3100], // /e/ ME
          [1.37, 680, 1800, 3000]
        ],
        [
          [0.00, 0.01],
          [0.04, 0.42], [0.28, 0.36],
          [0.33, 0.14], [0.41, 0.46], [0.65, 0.38],
          [0.70, 0.16], [0.76, 0.52], [1.00, 0.42],
          [1.05, 0.16], [1.13, 0.56], [1.36, 0.48],
          [1.37, 0.001]
        ],
        0.24,
        10
      );

      // === PHASE 2: GOKU'S EPIC BATTLE SCREAM "HAAAAAAAAAAAAA!!!" ===
      this._createVocalUnit(
        t0 + blastTime,
        1.42,
        [
          [0.00, 485 * pitchShift],
          [0.09, 575 * pitchShift],
          [0.55, 560 * pitchShift],
          [1.05, 500 * pitchShift],
          [1.40, 345 * pitchShift]
        ],
        [
          [0.00, 860, 1480, 2980],
          [0.25, 900, 1450, 3050],
          [1.40, 780, 1340, 2820]
        ],
        [
          [0.00, 0.02],
          [0.05, isUltra ? 0.88 : 0.78],
          [0.65, isUltra ? 0.76 : 0.68],
          [1.15, 0.42],
          [1.42, 0.001]
        ],
        0.38, // Intense heroic scream rasp
        15
      );

      // === KI CHARGING ENERGY SFX (0.00s - 1.44s) ===
      // Swirling Plasma Hum
      this._tone(95, 680, 1.44, 0.24, 'sawtooth', 0.0, 0.45);
      this._tone(190, 1120, 1.44, 0.16, 'sine', 0.0, 0.5);
      // Deep Sub-Bass Rising Pressure
      this._tone(48, 92, 1.42, 0.28, 'triangle', 0.0, 0.2);
      // Crackling Electric Ki Sparks
      for (let i = 0; i < 9; i++) {
        const sparkDelay = 0.12 + i * 0.14;
        const sparkPitch = 1400 + i * 260 + Math.random() * 500;
        this._tone(sparkPitch, sparkPitch * 0.45, 0.09, 0.12, 'sine', sparkDelay, 0.55);
        this._noise(0.06, 0.14, 3200, 5800, 'bandpass', sparkDelay, 3.0, 0.4);
      }

      // === KAMEHAMEHA BEAM EXPLOSION & ROAR (at 1.44s) ===
      const beamScale = isUltra ? 1.35 : 1.0;
      // Seismic Sub Drop
      this._tone(135, 34, 1.55, 0.52 * beamScale, 'sine', blastTime, 0.35);
      this._tone(95, 28, 1.3, 0.36 * beamScale, 'triangle', blastTime, 0.3);
      // Roaring Dual-Chorus Plasma Beam
      this._tone(275, 115, 1.65, 0.34 * beamScale, 'sawtooth', blastTime, 0.55);
      this._tone(281, 118, 1.65, 0.30 * beamScale, 'sawtooth', blastTime, 0.55);
      this._tone(550, 220, 1.4, 0.18 * beamScale, 'square', blastTime, 0.5);
      // Supersonic Beam Shockwave & Air Tear
      this._noise(0.28, 0.48 * beamScale, 2800, 480, 'lowpass', blastTime, 0.9, 0.65);
      this._noise(1.65, 0.38 * beamScale, 950, 320, 'bandpass', blastTime + 0.05, 0.65, 0.6);
      // Shimmering Energy Tail
      this._tone(1280, 640, 1.2, 0.12 * beamScale, 'sine', blastTime + 0.25, 0.7);
      return { chargeMs: 1440, blastMs: 1450 };
    },

    _playOssuBuffer(buf) {
      if (!this.ctx || !buf) return;
      const t0 = this.ctx.currentTime;
      const dur = buf.duration;
      this._duckBgm(t0, dur, 0.18);

      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(1.16, t0 + 0.015);
      g.gain.setValueAtTime(1.16, t0 + Math.max(0.05, dur - 0.08));
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(g);
      this._connectSfx(g, 0.22, 0.07);
      src.start(t0);

      // Subtle cheerful Kid Goku sparkle accent on greeting
      [587.33, 880, 1174.66].forEach((f, i) => this._tone(f, f, 0.24, 0.045, 'sine', 0.04 + i * 0.06, 0.45));
    },

    _playOssuSynthFallback() {
      if (!this.ctx) return;
      const t0 = this.ctx.currentTime;
      this._duckBgm(t0, 1.55, 0.18);

      // Part 1: "Oss-su!" (0.04s - 0.48s)
      this._createVocalUnit(
        t0 + 0.04, 0.42,
        [[0.00, 355], [0.10, 435], [0.22, 415], [0.34, 480], [0.42, 420]],
        [[0.00, 520, 900, 2650], [0.20, 410, 1280, 2600], [0.32, 405, 1360, 2640]],
        [[0.00, 0.01], [0.04, 0.56], [0.15, 0.08], [0.26, 0.10], [0.31, 0.54], [0.42, 0.001]],
        0.14, 5
      );
      this._noise(0.11, 0.18, 4800, 5800, 'highpass', 0.21, 1.5, 0.3);

      // Part 2: "O-ra Go-ku!" (0.60s - 1.55s)
      this._createVocalUnit(
        t0 + 0.60, 0.94,
        [[0.00, 365], [0.14, 410], [0.24, 425], [0.36, 390], [0.45, 435], [0.56, 488], [0.72, 505], [0.94, 400]],
        [[0.00, 525, 920, 2680], [0.20, 760, 1350, 2800], [0.44, 515, 940, 2720], [0.68, 405, 1360, 2660]],
        [[0.00, 0.01], [0.05, 0.50], [0.18, 0.34], [0.26, 0.54], [0.38, 0.12], [0.46, 0.58], [0.62, 0.06], [0.70, 0.62], [0.94, 0.001]],
        0.16, 8
      );
      [587.33, 880, 1174.66].forEach((f, i) => this._tone(f, f, 0.24, 0.05, 'sine', 0.06 + i * 0.05, 0.45));
    },

    playOssu() {
      this.init();
      if (!this.ctx) return;
      if (this.customOssuBuffer) {
        this._playOssuBuffer(this.customOssuBuffer);
        return;
      }
      if (this._ossuLoadPromise) {
        this._ossuLoadPromise.then(buf => {
          if (buf && !this.muted) this._playOssuBuffer(buf);
          else if (!this.customOssuBuffer) this._playOssuSynthFallback();
        }).catch(() => this._playOssuSynthFallback());
        return;
      }
      this._playOssuSynthFallback();
    },

    playAttackEffort() {
      this.init();
      if (!this.ctx) return;
      const t0 = this.ctx.currentTime;
      this._createVocalUnit(
        t0,
        0.22,
        [[0.0, 380], [0.08, 490], [0.22, 360]],
        [[0.0, 820, 1450, 2900], [0.22, 740, 1300, 2700]],
        [[0.0, 0.01], [0.03, 0.42], [0.22, 0.001]],
        0.22,
        6
      );
    },

    _zzfx(params) {
      if (this.muted || typeof zzfx !== 'function') return;
      try { zzfx(...params); } catch (e) {}
    },

    playMeleeSwing(step = 1) {
      this.init();
      if (!this.ctx) return;
      const pitch = step === 3 ? 1.35 : (step === 2 ? 1.15 : 1.0);
      this._noise(step === 3 ? 0.18 : 0.12, 0.22, 900 * pitch, 2400 * pitch, 'bandpass', 0, 1.1, 0.28);
      this._tone(240 * pitch, 110, 0.10, 0.12, 'triangle', 0, 0.2);
      this._zzfx([0.35, 0.08, 320 * pitch, 0.01, 0.04, 0.09, 2, 1.4, -18, 0, 0, 0, 0, 0.4]);
      if (step === 3) this.playAttackEffort();
    },

    playCombatHit(heavy = false, blocked = false) {
      this.init();
      if (!this.ctx) return;
      if (blocked) {
        this._tone(160, 95, 0.09, 0.24, 'triangle', 0, 0.25);
        this._noise(0.06, 0.16, 1800, 900, 'bandpass', 0, 1.6, 0.2);
        this._zzfx([0.45, 0.05, 620, 0.005, 0.04, 0.12, 1, 2.2, 0, 0, 120, 0.02]);
        return;
      }
      // Classic Dragon Ball anime punch thwack + ZzFX arcade crunch impact!
      this._tone(heavy ? 185 : 220, 42, heavy ? 0.22 : 0.14, heavy ? 0.48 : 0.36, 'sine', 0, 0.35);
      this._noise(heavy ? 0.16 : 0.10, heavy ? 0.36 : 0.26, 2200, 620, 'lowpass', 0, 1.0, 0.42);
      this._tone(heavy ? 540 : 420, 160, 0.09, heavy ? 0.22 : 0.14, 'square', 0, 0.3);
      this._zzfx(heavy
        ? [0.75, 0.05, 130, 0.01, 0.08, 0.22, 4, 2.6, -6, 0, 0, 0, 0, 1.4, 0, 0.2]
        : [0.55, 0.08, 195, 0.008, 0.05, 0.14, 4, 1.9, -9, 0, 0, 0, 0, 0.9]);
    },

    playEnemySteal() {
      this.init();
      if (!this.ctx) return;
      this._noise(0.22, 0.26, 1400, 3200, 'bandpass', 0, 0.9, 0.45);
      [587.33, 466.16, 369.99].forEach((f, idx) => {
        this._tone(f, f * 0.92, 0.22, 0.20, 'sawtooth', idx * 0.085, 0.5);
      });
    },

    playEnemyDefeat() {
      this.init();
      if (!this.ctx) return;
      this._tone(680, 140, 0.42, 0.20, 'sine', 0, 0.45);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this._tone(f, f, 0.34, 0.16, 'triangle', 0.10 + idx * 0.055, 0.65);
      });
    },

    /* =================================================================
       LUXURIOUS OPEN-WORLD & SHENRON SOUND EFFECTS
       ================================================================= */
    playJump() {
      this.init();
      if (!this.ctx) return;
      this._noise(0.18, 0.16, 1200, 2200, 'highpass', 0, 0.6, 0.25);
      this._tone(160, 360, 0.16, 0.14, 'triangle', 0, 0.25);
      this._zzfx([0.32, 0.06, 260, 0.01, 0.05, 0.12, 0, 1.2, 16]);
    },

    playLand(impact = 1, surface = 'grass') {
      this.init();
      if (!this.ctx) return;
      const force = Math.min(1.4, Math.max(0.35, impact));
      if (surface === 'water') {
        this._noise(0.28, 0.24 * force, 900, 2600, 'bandpass', 0, 0.8, 0.45);
        this._tone(240, 110, 0.14, 0.12 * force, 'sine', 0, 0.3);
      } else {
        this._noise(0.14, 0.18 * force, 220, 110, 'lowpass', 0, 0.8, 0.25);
        this._tone(90, 40, 0.12, 0.18 * force, 'sine', 0, 0.2);
      }
    },

    playStep(isRun = false, intensity = 1, surface = 'grass') {
      this.init();
      if (!this.ctx) return;
      const strength = Math.min(1.25, Math.max(0.35, intensity));
      if (surface === 'water') {
        this._noise(0.16, (isRun ? 0.19 : 0.12) * strength, 1300 + Math.random() * 400, 650, 'bandpass', 0, 1.1, 0.35);
      } else if (surface === 'stone') {
        this._noise(0.06, (isRun ? 0.13 : 0.08) * strength, 1300 + Math.random() * 350, 800, 'bandpass', 0, 1.6, 0.3);
        this._tone(145, 72, 0.05, (isRun ? 0.09 : 0.05) * strength, 'triangle', 0, 0.15);
      } else {
        this._noise(isRun ? 0.1 : 0.075, (isRun ? 0.12 : 0.075) * strength, 680 + Math.random() * 240, 420, 'bandpass', 0, 0.9, 0.2);
        this._tone(88 + Math.random() * 14, 44, 0.06, (isRun ? 0.09 : 0.05) * strength, 'sine', 0, 0.12);
      }
    },

    playSwimStroke() {
      this.init();
      if (!this.ctx) return;
      this._noise(0.26, 0.16, 750, 1450, 'bandpass', 0, 0.9, 0.4);
      this._tone(120, 75, 0.14, 0.07, 'sine', 0.02, 0.25);
    },

    playVault() {
      this.init();
      if (!this.ctx) return;
      this.playAttackEffort();
      this._noise(0.36, 0.22, 900, 2600, 'bandpass', 0, 0.7, 0.4);
      this._tone(180, 780, 0.34, 0.22, 'sine', 0, 0.45);
      // Bamboo/Magic Staff resonant clack + ZzFX telescopic zip!
      this._tone(520, 440, 0.08, 0.18, 'triangle', 0.02, 0.4);
      this._zzfx([0.45, 0.04, 240, 0.01, 0.08, 0.20, 1, 1.5, 24, 0, 180, 0.04]);
    },

    playNimbusSummon() {
      this.init();
      if (!this.ctx) return;
      this._noise(0.55, 0.18, 520, 1600, 'bandpass', 0, 0.6, 0.55);
      // Lush Golden Harp Glissando
      [440, 554.37, 659.25, 880, 1108.73, 1318.51].forEach((freq, idx) => {
        this._tone(freq, freq, 0.38, 0.16, 'triangle', idx * 0.048, 0.65);
      });
    },

    playSkyRingBoost() {
      this.init();
      if (!this.ctx) return;
      this._noise(0.45, 0.22, 1200, 3200, 'bandpass', 0, 0.8, 0.55);
      [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, idx) => {
        this._tone(f, f * 1.02, 0.35, 0.18, 'sine', idx * 0.035, 0.7);
      });
    },

    playBoulderDestroy() {
      this.init();
      if (!this.ctx) return;
      this._tone(110, 32, 0.55, 0.42, 'sine', 0, 0.45);
      this._noise(0.65, 0.38, 1200, 160, 'lowpass', 0, 0.8, 0.55);
      this._noise(0.32, 0.22, 2600, 900, 'bandpass', 0.03, 1.4, 0.5);
      this._zzfx([0.65, 0.05, 88, 0.02, 0.14, 0.35, 4, 2.4, -3, 0, 0, 0, 0, 1.8, 0, 0.35]);
    },

    playKameTrailExplosion(intensity = 1, heavy = false) {
      this.init();
      if (!this.ctx) return;
      const lvl = Math.min(1.2, Math.max(0.35, intensity));
      this._tone(heavy ? 95 : 135, 30, heavy ? 0.52 : 0.32, (heavy ? 0.26 : 0.16) * lvl, 'sine', 0, 0.4);
      this._noise(heavy ? 0.55 : 0.34, (heavy ? 0.24 : 0.14) * lvl, 980, 140, 'lowpass', 0, 0.85, 0.5);
      this._noise(0.20, 0.12 * lvl, 2400, 750, 'bandpass', 0.02, 1.3, 0.45);
    },

    playBallCollect(ballIndex = 1) {
      this.init();
      if (!this.ctx) return;
      this._noise(0.42, 0.12, 2400, 4200, 'highpass', 0, 0.5, 0.65);
      // Luxurious Ascending Crystal Harp & Fanfare Chord + ZzFX Magic Sparkle Chime
      const root = 523.25 * Math.pow(1.045, Math.max(0, ballIndex - 1));
      const intervals = [1, 1.25, 1.5, 2, 2.5, 3];
      intervals.forEach((mul, idx) => {
        this._tone(root * mul, root * mul, 0.55, 0.22, 'triangle', idx * 0.06, 0.75);
        this._tone(root * mul * 2, root * mul * 2, 0.45, 0.09, 'sine', idx * 0.06 + 0.02, 0.85);
      });
      this._zzfx([0.45, 0.02, 660, 0.02, 0.12, 0.28, 0, 1.1, 0, 0, 260, 0.07, 0.05]);
    },

    playRadarBeep(isUrgent = false) {
      this.init();
      if (!this.ctx) return;
      const f = isUrgent ? 2093 : 1760;
      this._tone(f, f, 0.07, 0.09, 'sine', 0, 0.45);
      if (isUrgent) {
        this._tone(f * 1.12, f * 1.12, 0.07, 0.08, 'sine', 0.09, 0.45);
      }
    },

    playRadarPulseScan() {
      this.init();
      if (!this.ctx) return;
      [1320, 1760, 2349].forEach((f, idx) => {
        this._tone(f, f, 0.12, 0.12, 'sine', idx * 0.07, 0.6);
      });
    },

    playShenronSummon() {
      this.init();
      if (!this.ctx) return;
      this.setBgmMode('shenron');
      // Delay looping theme until the cinematic summoning overture resolves (~2.6s)
      this.nextNoteTime = this.ctx.currentTime + 2.55;

      // 1. Sky-Splitting Thunderclap & Sub-Bass Shockwave (0.0s)
      this._tone(102, 26, 2.4, 0.58, 'sine', 0, 0.65);
      this._noise(2.6, 0.48, 720, 88, 'lowpass', 0, 0.65, 0.78);
      this._noise(0.38, 0.38, 3400, 880, 'bandpass', 0.04, 1.3, 0.70);

      // 2. 7 Awakening Dragon Ball Crystal Chimes + Accelerating Timpani Roll (0.2s -> 1.6s)
      const orbChimes = [587.33, 659.25, 698.46, 880.00, 932.33, 1108.73, 1174.66];
      orbChimes.forEach((f, i) => {
        const d = 0.22 + i * 0.14;
        this._tone(f, f * 1.003, 0.72, 0.14, 'triangle', d, 0.80);
        this._tone(f * 2, f * 2, 0.50, 0.05, 'sine', d + 0.02, 0.85);
      });
      for (let r = 0; r < 8; r++) {
        const rd = 0.35 + r * (0.17 - r * 0.009);
        this._playBgmTaiko(this.ctx.currentTime + rd, 0.11 + r * 0.028);
      }

      // 3. Golden Summoning Pillar Rising Harmonic Swell (0.35s -> 2.1s)
      this._tone(110, 587.33, 1.85, 0.22, 'sawtooth', 0.35, 0.75);
      this._tone(165, 880.00, 1.85, 0.14, 'triangle', 0.35, 0.80);

      // 4. Shenlong's Deep Earth-Shaking Dragon Roar (synced to head emergence at 1.65s!)
      const tRoar = this.ctx.currentTime + 1.62;
      this._tone(88, 34, 1.85, 0.36, 'sawtooth', 1.62, 0.65);
      this._createVocalUnit(
        tRoar,
        1.85,
        [
          [0.00, 98],
          [0.35, 134],
          [1.00, 114],
          [1.85, 62]
        ],
        [
          [0.00, 290, 640, 1400],
          [0.50, 410, 820, 1620],
          [1.85, 240, 520, 1150]
        ],
        [
          [0.00, 0.01],
          [0.20, 0.76],
          [1.05, 0.64],
          [1.85, 0.001]
        ],
        0.52,
        4.8
      );

      // 5. Majestic 4-Chord Epic Orchestral Brass + Choir Arrival Fanfare
      const chords = [
        [146.83, 220.00, 293.66, 349.23],        // Dm
        [116.54, 233.08, 293.66, 349.23],        // Bb/D
        [110.00, 220.00, 277.18, 329.63, 440.0], // A7
        [73.42, 146.83, 220.00, 293.66, 440.00, 587.33] // Towering D5 Dragon Chord
      ];
      chords.forEach((chord, step) => {
        const delay = 0.75 + step * 0.56;
        chord.forEach(freq => {
          this._tone(freq, freq * 1.003, 1.15, 0.11, 'sawtooth', delay, 0.70);
          this._tone(freq * 0.5, freq * 0.5, 1.15, 0.08, 'triangle', delay, 0.50);
        });
      });
    },

    playWishGranted(isFinalWish = false) {
      this.init();
      if (!this.ctx) return;

      // Radiant Heavenly Chimes & Golden Power Swell (keeps epic Shenlong BGM for wishes 1 & 2!)
      const notes = [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.66, 1479.98];
      notes.forEach((f, idx) => {
        this._tone(f, f, isFinalWish ? 1.55 : 1.05, 0.17, 'triangle', idx * 0.065, 0.82);
        this._tone(f * 2, f * 2, 1.0, 0.07, 'sine', idx * 0.065 + 0.02, 0.90);
      });
      this._noise(1.15, 0.18, 1600, 4200, 'highpass', 0.08, 0.45, 0.78);
      this._playBgmTaiko(this.ctx.currentTime + 0.05, 0.28);

      // Dramatic Dragon Approval Chord
      const brassChord = isFinalWish
        ? [146.83, 293.66, 369.99, 440.00, 587.33, 739.99] // Grand D Major Ascension
        : [146.83, 220.00, 293.66, 440.00, 587.33];        // Resonant D5 Power Chord
      brassChord.forEach(f => {
        this._tone(f, f * 1.002, isFinalWish ? 2.1 : 1.25, 0.12, 'sawtooth', 0.35, 0.72);
      });

      if (isFinalWish) {
        // Ascending sky whoosh as Shenlong dissolves into golden light
        this._noise(1.45, 0.26, 420, 2600, 'bandpass', 0.25, 0.85, 0.75);
        this.setBgmMode('explore');
      }
    },

    playDiscoveryFanfare() {
      this.init();
      if (!this.ctx) return;
      // Shimmering Zelda/Kakarot-inspired D Major pentatonic discovery chime
      [587.33, 739.99, 880.00, 1174.66].forEach((f, idx) => {
        this._tone(f, f * 1.003, 0.55, 0.12, 'triangle', idx * 0.085, 0.65);
        this._tone(f * 2, f * 2, 0.38, 0.04, 'sine', idx * 0.085 + 0.02, 0.72);
      });
    },

    playCookSizzle() {
      this.init();
      if (!this.ctx) return;
      this._noise(0.55, 0.16, 2200, 5200, 'highpass', 0, 1.2, 0.32);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this._tone(f, f, 0.26, 0.11, 'triangle', 0.25 + idx * 0.075, 0.45);
      });
    },

    playSenzuCrunch() {
      this.init();
      if (!this.ctx) return;
      this._noise(0.10, 0.28, 1600, 4200, 'bandpass', 0, 1.4, 0.22);
      [440, 554.37, 659.25, 880, 1108.73].forEach((f, idx) => {
        this._tone(f, f, 0.34, 0.11, 'sine', 0.06 + idx * 0.055, 0.6);
      });
    },

    playQuestAccept() {
      this.init();
      if (!this.ctx) return;
      [392.00, 493.88, 587.33].forEach((f, idx) => {
        this._tone(f, f, 0.28, 0.13, 'triangle', idx * 0.08, 0.48);
      });
    },

    playQuestComplete() {
      this.init();
      if (!this.ctx) return;
      [587.33, 739.99, 880.00, 1174.66, 1479.98].forEach((f, idx) => {
        this._tone(f, f, 0.42, 0.14, 'triangle', idx * 0.075, 0.58);
      });
    }
  };

  // Prefetch built-in sound files over HTTP only when embedded bundles aren't already loaded
  if (typeof window !== 'undefined' && typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:')) {
    if (!window.PROJECT_KAME_AUDIO_B64) S.prefetchProjectKame();
    if (!window.PROJECT_OSSU_AUDIO_B64) S.prefetchProjectOssu();
  }

  if (global.Game && global.Game.Views) {
    global.Game.Views.AudioView = S;
  }
})(window);

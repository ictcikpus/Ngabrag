/* NGABRAG modular core — extracted without changing game behavior. */
(function (root) {
  'use strict';
  root.NgabragAudio = Object.freeze({
    create({ GameState, Haptics, clamp }) {
    class SoundEngine {
      constructor() {
        this.ctx = null;
        this.noiseBuffer = null;
        this.engineNodes = null;
        this.radioTimer = null;
        this.radioStep = 0;
        this.soundscape = { mode: '', musicIn: 0, natureIn: 0, windIn: 0 };
        this.hospitalSound = { beepIn: 0, roomIn: 0 };
        this._lastNpcHurt = -Infinity;
        this._lastHeroGrunt = -Infinity;
        this._lastPvpGrunt = -Infinity;
        this._lastRemotePvpGrunt = -Infinity;
        this._lastHeroAttackVoice = -Infinity;
        this._lastNpcFear = -Infinity;
        this._lastDestruction = -Infinity;
        // Short real human recordings, stored locally for offline/PWA play.
        this.voicePools = {
          maleHurt: ['./assets/voices/male-hurt-1.mp3', './assets/voices/male-hurt-2.mp3'],
          femaleHurt: ['./assets/voices/female-hurt-1.mp3', './assets/voices/female-hurt-2.mp3',
            './assets/voices/female-hurt-3.mp3', './assets/voices/female-hurt-4.mp3'],
          maleScream: ['./assets/voices/male-scream.mp3'],
          femaleScream: ['./assets/voices/female-scream.mp3']
        };
        this.voiceBuffers = new Map();
        this.voiceLoading = null;
        this._lastVoiceClip = Object.create(null);
        this.rainBuffer = null;
        this.rainLoading = null;
        this.rainNodes = null;
        this.rainSilentAt = null;
        this._bindUnlock();
      }

      _bindUnlock() {
        const unlock = () => {
          if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
              this.ctx = new AudioCtx();
              this._createNoiseBuffer();
            }
          }
          if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
          }
          if (this.ctx && GameState.audioEnabled) {
            this._loadVoices();
            this._loadRain();
          }
        };
        const options = { capture: true, passive: true };
        window.addEventListener('pointerdown', unlock, options);
        window.addEventListener('pointerup', unlock, options);
        window.addEventListener('keydown', unlock, options);
      }

      _createNoiseBuffer() {
        if (!this.ctx) return;
        const length = this.ctx.sampleRate * 1.5;
        const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buffer;
        this._buildMaster();
      }

      _ready() {
        if (!GameState.audioEnabled) return false;
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            this.ctx = new AudioCtx();
            this._createNoiseBuffer();
          }
        }
        if (!this.ctx) return false;
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        this._loadVoices();
        this._loadRain();
        return true;
      }

      _loadVoices() {
        if (this.voiceLoading || !this.ctx || typeof fetch !== 'function' ||
            typeof this.ctx.decodeAudioData !== 'function') return;
        const paths = [...new Set(Object.values(this.voicePools).flat())];
        this.voiceLoading = Promise.all(paths.map(async path => {
          try {
            const response = await fetch(path);
            if (!response.ok) return;
            const bytes = await response.arrayBuffer();
            const decoded = await this.ctx.decodeAudioData(bytes);
            if (decoded && decoded.duration > 0) this.voiceBuffers.set(path, decoded);
          } catch (error) {
            // An old cache, unsupported decoder, or offline first load may miss a clip.
            // The original procedural effect remains a safe fallback.
          }
        })).catch(() => {});
      }

      _loadRain() {
        if (this.rainLoading || !this.ctx || typeof fetch !== 'function' ||
            typeof this.ctx.decodeAudioData !== 'function') return;
        this.rainLoading = fetch('./assets/ambient/rain-natural.mp3')
          .then(response => {
            if (!response.ok) throw new Error('Rain recording unavailable');
            return response.arrayBuffer();
          })
          .then(bytes => this.ctx.decodeAudioData(bytes))
          .then(buffer => { if (buffer && buffer.duration > 0) this.rainBuffer = buffer; })
          .catch(() => { /* Fall back to soft continuous noise if offline or unsupported. */ });
      }

      _playHumanVoice(kind = 'hurt', isFemale = false, strength = 1) {
        if (!this._ready()) return false;
        const key = `${isFemale ? 'female' : 'male'}${kind === 'scream' ? 'Scream' : 'Hurt'}`;
        const available = this.voicePools[key].filter(path => this.voiceBuffers.has(path));
        if (!available.length) return false;
        const previous = this._lastVoiceClip[key];
        const choices = available.length > 1 ? available.filter(path => path !== previous) : available;
        const path = choices[Math.floor(Math.random() * choices.length)];
        this._lastVoiceClip[key] = path;
        const source = this.ctx.createBufferSource();
        source.buffer = this.voiceBuffers.get(path);
        source.playbackRate.value = 0.95 + Math.random() * 0.10;
        const gain = this.ctx.createGain();
        // The impact must stay in front of the mix; vocals are just accents.
        gain.gain.value = clamp((kind === 'scream' ? 0.22 : (isFemale ? 0.25 : 0.19)) * strength, 0.06, 0.38);
        source.connect(gain);
        this._route(gain, (Math.random() - 0.5) * 0.28, 0.035);
        source.onended = () => { source.disconnect(); gain.disconnect(); };
        source.start();
        return true;
      }

      get dest() {
        return this.master || this.ctx.destination;
      }

      _buildMaster() {
        const c = this.ctx;
        if (this.master) return;
        try {
          this.master = c.createGain();
          this.master.gain.value = 0.92;
          const comp = c.createDynamicsCompressor();
          comp.threshold.value = -16;
          comp.knee.value = 14;
          comp.ratio.value = 5;
          comp.attack.value = 0.004;
          comp.release.value = 0.2;
          this.master.connect(comp);
          comp.connect(c.destination);

          // Small-room reverb for impacts, bell & crowd (generated impulse response)
          const irLen = Math.floor(c.sampleRate * 0.9);
          const ir = c.createBuffer(2, irLen, c.sampleRate);
          for (let ch = 0; ch < 2; ch++) {
            const d = ir.getChannelData(ch);
            for (let i = 0; i < irLen; i++) {
              d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.6);
            }
          }
          const conv = c.createConvolver();
          conv.buffer = ir;
          this.wetBus = c.createGain();
          this.wetBus.gain.value = 0.55;
          this.wetBus.connect(conv);
          conv.connect(this.master);
        } catch (e) {
          this.master = null;
          this.wetBus = null;
        }
      }

      setDucked(ducked) {
        if (!this.master || this._isDucked === ducked) return;
        this._isDucked = ducked;
        this.master.gain.setTargetAtTime(ducked ? 0.0001 : 0.92, this.ctx.currentTime, 0.045);
      }

      _route(node, pan = 0, wet = 0) {
        let out = node;
        if (pan && this.ctx.createStereoPanner) {
          const p = this.ctx.createStereoPanner();
          p.pan.value = clamp(pan, -1, 1);
          out.connect(p);
          out = p;
        }
        out.connect(this.dest);
        if (wet > 0 && this.wetBus) {
          const w = this.ctx.createGain();
          w.gain.value = wet;
          out.connect(w);
          w.connect(this.wetBus);
        }
      }

      playTone(freq, duration = 0.14, type = 'sine', gainVal = 0.08, endFreq = null, delay = 0, wet = 0, pan = 0) {
        if (!this._ready()) return;
        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
        }
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.008, duration * 0.2));
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(gain);
        this._route(gain, pan, wet);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      }

      playNoiseBurst({ duration = 0.12, filterType = 'bandpass', startFreq = 800, endFreq = 300, Q = 1.5, gainVal = 0.1, delay = 0, wet = 0, pan = 0, attack = 0.004 }) {
        if (!this._ready() || !this.noiseBuffer) return;
        const now = this.ctx.currentTime + delay;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.setValueAtTime(startFreq, now);
        if (endFreq) {
          filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
        }
        filter.Q.value = Q;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(gainVal, now + Math.min(attack, duration * 0.4));
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        src.connect(filter);
        filter.connect(gain);
        this._route(gain, pan, wet);
        src.start(now, Math.random() * 0.8);
        src.stop(now + duration + 0.02);
      }

      // The score and local wildlife are generated on demand; human voices use
      // compact local recordings. Spaced events avoid piling up nodes on phones.
      updateSoundscape(dt, { hour = 16, danger = false, wanted = 0, hostile = false, forest = false, hospital = false } = {}) {
        if (!GameState.started || !GameState.audioEnabled) return;
        const h = ((Number(hour) || 0) % 24 + 24) % 24;
        const mode = hospital ? 'hospital' : (danger ? 'danger' : (wanted >= 2 || hostile ? 'chase' :
          (h >= 19 || h < 5 ? 'night' : (h < 10 ? 'morning' : (h >= 17.5 ? 'evening' : 'day')))));
        const score = this.soundscape;
        if (mode !== score.mode) {
          score.mode = mode;
          score.musicIn = 0;
          score.natureIn = mode === 'danger' || mode === 'chase' ? 2 : 0.15;
        }
        score.musicIn -= dt;
        score.natureIn -= dt;
        score.windIn -= dt;
        if (mode === 'hospital') {
          this.updateHospitalAmbience(dt);
          return;
        }

        // Radio in a vehicle remains audible, so environmental music ducks.
        const volume = GameState.inVehicle && GameState.radioIndex !== 3 ? 0.35 : 1;
        if (score.musicIn <= 0) {
          const music = {
            morning: [196, 246.94, 293.66], day: [174.61, 220, 261.63],
            evening: [164.81, 196, 246.94], night: [130.81, 164.81, 196],
            chase: [110, 130.81, 164.81], danger: [65.41, 97.99, 116.54]
          }[mode];
          const urgent = mode === 'danger' || mode === 'chase';
          const length = urgent ? 2.2 : 4.6;
          // Soft pads use overlapping envelopes with no perpetual oscillators.
          music.forEach((note, index) => this.playTone(
            note, length * 0.83, urgent ? 'triangle' : 'sine',
            (urgent ? 0.022 : 0.012) * volume * (index === 0 ? 1 : 0.65),
            note * (urgent ? 0.985 : 1.004), index * 0.075, urgent ? 0.06 : 0.22
          ));
          if (urgent) {
            // Cinematic low heartbeat under danger, deliberately below combat FX.
            this.playTone(72, 0.22, 'sine', 0.083 * volume, 46);
            this.playTone(76, 0.2, 'sine', 0.055 * volume, 45, 0.41);
            this.playNoiseBurst({ duration: 0.22, filterType: 'lowpass', startFreq: 380,
              endFreq: 90, gainVal: 0.045 * volume, delay: 0.8 });
          }
          score.musicIn = length * (urgent ? 0.92 : 0.96);
        }

        if (score.natureIn <= 0 && mode !== 'danger' && mode !== 'chase') {
          const pan = (Math.random() - 0.5) * 1.4;
          if (mode === 'night') {
            // Cricket pulse (5 chirps) with slight variations and stereo position.
            const pitch = 3250 + Math.random() * 850;
            for (let i = 0; i < 5; i++) this.playTone(
              pitch + i * 18, 0.038, 'sine', 0.016 * volume, pitch * 0.95,
              i * 0.095, 0, pan
            );
            score.natureIn = 1.7 + Math.random() * 2.5;
          } else if (mode === 'morning' || mode === 'evening' || forest) {
            // Birds: short pitch sweeps, not continuous synthetic whistles.
            const pitch = 1200 + Math.random() * 700;
            for (let i = 0; i < 3; i++) this.playTone(
              pitch + i * 130, 0.11, 'sine', 0.028 * volume,
              pitch * 1.28 + i * 95, i * 0.17, 0.1, pan
            );
            score.natureIn = 3.0 + Math.random() * 3;
          } else {
            score.natureIn = 4.5;
          }
        }
        if (score.windIn <= 0 && mode !== 'danger') {
          this.playNoiseBurst({ duration: 1.4, filterType: 'lowpass',
            startFreq: forest ? 800 : 520, endFreq: 180, Q: 0.45,
            gainVal: 0.009 * volume, attack: 0.26, pan: (Math.random() - 0.5) * 0.7 });
          score.windIn = 3.2 + Math.random() * 1.5;
        }
      }

      // Hospital cues work for both walking through the RS door and recovery
      // after a knockout. Timed pulses, not loops, keep audio light on Android.
      playHospitalTransition(stage = 'enter') {
        if (!this._ready()) return;
        this.hospitalSound.beepIn = Math.max(this.hospitalSound.beepIn, 0.45);
        if (stage === 'emergency') {
          this.playTone(510, 0.32, 'triangle', 0.065, 700);
          this.playTone(680, 0.31, 'triangle', 0.05, 470, 0.33);
          this.playNoiseBurst({ duration: 0.56, filterType: 'bandpass',
            startFreq: 1700, endFreq: 450, Q: 0.55, gainVal: 0.06, attack: 0.06 });
        } else if (stage === 'discharge') {
          [660, 784, 988].forEach((freq, index) => this.playTone(
            freq, 0.25, 'sine', 0.035, freq * 1.008, index * 0.16, 0.12
          ));
        } else {
          // Automatic sliding door: soft air movement and latch.
          this.playNoiseBurst({ duration: 0.42, filterType: 'bandpass',
            startFreq: stage === 'exit' ? 550 : 1200,
            endFreq: stage === 'exit' ? 1200 : 400,
            Q: 0.7, gainVal: 0.06, attack: 0.1 });
          this.playTone(stage === 'exit' ? 520 : 680, 0.11, 'sine', 0.035,
            stage === 'exit' ? 400 : 900, 0.23, 0.08);
        }
      }

      updateHospitalAmbience(dt) {
        if (!GameState.audioEnabled || !GameState.started) return;
        const ward = this.hospitalSound;
        ward.beepIn -= dt;
        ward.roomIn -= dt;
        if (ward.beepIn <= 0) {
          this.playTone(840, 0.105, 'sine', 0.034, 830, 0, 0.08);
          ward.beepIn = 1.05;
        }
        if (ward.roomIn <= 0) {
          this.playNoiseBurst({ duration: 1.25, filterType: 'lowpass',
            startFreq: 740, endFreq: 260, Q: 0.5, gainVal: 0.012,
            attack: 0.2 });
          ward.roomIn = 2.7 + Math.random() * 0.6;
        }
      }

      playPoliceSiren(distanceGain = 1, pan = 0) {
        const vol = clamp(Number(distanceGain) || 0, 0, 1);
        if (vol <= 0) return;
        this.playTone(660, 0.38, 'triangle', 0.105 * vol, 940, 0, 0, pan);
        this.playTone(940, 0.38, 'triangle', 0.105 * vol, 660, 0.39, 0, pan);
        this.playTone(1320, 0.36, 'sine', 0.016 * vol, 1880, 0, 0, pan);
        this.playTone(1880, 0.36, 'sine', 0.016 * vol, 1320, 0.39, 0, pan);
      }

      playDestruction(large = false, distance = 0) {
        if (!this._ready()) return;
        if (this.ctx.currentTime - this._lastDestruction < 0.65) return;
        const volume = clamp(1 - distance / 110, 0, 1);
        if (volume < 0.06) return;
        this._lastDestruction = this.ctx.currentTime;
        const scale = volume * (large ? 1 : 0.65);
        this.playNoiseBurst({ duration: large ? 1.6 : 0.9, filterType: 'lowpass',
          startFreq: 2300, endFreq: 70, Q: 0.55, gainVal: 0.28 * scale,
          attack: 0.025, wet: 0.2 });
        this.playTone(72, large ? 1.1 : 0.55, 'sine', 0.22 * scale, 27, 0.03, 0.25);
        this.playNoiseBurst({ duration: 0.7, filterType: 'bandpass',
          startFreq: 850, endFreq: 135, Q: 1.4, gainVal: 0.13 * scale,
          delay: 0.13, wet: 0.16 });
        if (large) this.playNoiseBurst({ duration: 0.8, filterType: 'highpass',
          startFreq: 1750, endFreq: 550, Q: 0.9, gainVal: 0.075 * scale, delay: 0.24 });
      }

      playNpcHurt(isFemale = false, knockedOut = false) {
        const now = performance.now();
        if (now - this._lastNpcHurt < 900 || Math.random() > (knockedOut ? 0.60 : 0.28)) return;
        this._lastNpcHurt = now;
        const scream = knockedOut && Math.random() < 0.32;
        if (!this._playHumanVoice(scream ? 'scream' : 'hurt', isFemale, knockedOut ? 0.95 : 0.80)) {
          this.playVowelCry(knockedOut ? 'ah' : (Math.random() > 0.5 ? 'ah' : 'uh'),
            isFemale, knockedOut ? 0.80 : 0.55);
        }
      }

      playNpcFear(isFemale = false) {
        const now = performance.now();
        if (now - this._lastNpcFear < 3000) return;
        if (!GameState.audioEnabled) return;
        this._lastNpcFear = now;
        if (!this._playHumanVoice('scream', isFemale, 0.95)) {
          this.playVowelCry('ah', isFemale, 1.35);
        }
      }

      playMonsterPain(heavy = false) {
        if (!this._ready()) return;
        const now = this.ctx.currentTime;
        if (now < (this._nextMonsterPain || 0)) return;
        this._nextMonsterPain = now + (heavy ? 0.5 : 0.85);
        this.playTone(135, heavy ? 0.65 : 0.36, 'sawtooth', heavy ? 0.1 : 0.07, 54, 0, 0.16);
        this.playNoiseBurst({ duration: heavy ? 0.65 : 0.33, filterType: 'bandpass',
          startFreq: 530, endFreq: 140, Q: 0.8, gainVal: heavy ? 0.16 : 0.1, wet: 0.18 });
      }

      updateVehicleEngine(dt, vehicle) {
        if (!GameState.audioEnabled || !GameState.started || GameState.paused || !vehicle) {
          this.stopVehicleEngine();
          return;
        }
        if (!this._ready()) return;

        if (!this.engineNodes) {
          const now = this.ctx.currentTime;
          const osc1 = this.ctx.createOscillator();
          const osc2 = this.ctx.createOscillator();
          const filter = this.ctx.createBiquadFilter();
          const masterGain = this.ctx.createGain();

          osc1.type = 'sawtooth';
          osc2.type = 'triangle';
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(280, now);
          masterGain.gain.setValueAtTime(0.001, now);

          osc1.connect(filter);
          osc2.connect(filter);
          filter.connect(masterGain);
          masterGain.connect(this.dest);

          osc1.start(now);
          osc2.start(now);
          this.engineNodes = { osc1, osc2, filter, masterGain };
        }

        const now = this.ctx.currentTime;
        const isBike = vehicle.type === 'motorbike';
        const speedRatio = clamp(Math.abs(vehicle.speed) / Math.max(1, vehicle.maxSpeed), 0, 1.25);
        const gearCount = isBike ? 6 : 5;
        const gearProgress = (speedRatio * gearCount) % 1;
        const rpmRatio = speedRatio < 0.04 ? 0.08 : (0.28 + gearProgress * 0.72);

        const baseFreq = isBike ? (68 + rpmRatio * 145) : (42 + rpmRatio * 88);
        const subFreq = isBike ? baseFreq * 1.5 : baseFreq * 0.5;
        const cutoff = isBike ? (260 + rpmRatio * 920) : (180 + rpmRatio * 540);
        const vol = isBike ? (0.032 + rpmRatio * 0.038) : (0.038 + rpmRatio * 0.042);

        this.engineNodes.osc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
        this.engineNodes.osc2.frequency.setTargetAtTime(subFreq, now, 0.05);
        this.engineNodes.filter.frequency.setTargetAtTime(cutoff, now, 0.06);
        this.engineNodes.masterGain.gain.setTargetAtTime(vol, now, 0.06);
      }

      stopVehicleEngine() {
        if (!this.engineNodes) return;
        try {
          this.engineNodes.osc1.stop();
          this.engineNodes.osc2.stop();
          this.engineNodes.osc1.disconnect();
          this.engineNodes.osc2.disconnect();
          this.engineNodes.filter.disconnect();
          this.engineNodes.masterGain.disconnect();
        } catch (e) {}
        this.engineNodes = null;
      }

      playHorn(vehicleType = 'coupe') {
        if (vehicleType === 'bicycle') {
          this.playTone(2200, 0.12, 'sine', 0.06, 2100);
          this.playTone(2650, 0.22, 'sine', 0.05, 2550, 0.12);
          return;
        }
        if (vehicleType === 'horse') {
          this.playTone(520, 0.2, 'sawtooth', 0.06, 960);
          this.playTone(960, 0.32, 'sawtooth', 0.055, 420, 0.16);
          this.playTone(380, 0.28, 'triangle', 0.05, 300, 0.42);
          return;
        }
        if (vehicleType === 'motorbike') {
          this.playTone(540, 0.16, 'square', 0.065, 535);
        } else {
          this.playTone(392, 0.24, 'sawtooth', 0.055, 390);
          this.playTone(494, 0.24, 'sawtooth', 0.055, 492);
        }
      }

      playDriftScreech() {
        this.playNoiseBurst({
          duration: 0.16,
          filterType: 'bandpass',
          startFreq: 1650,
          endFreq: 1320,
          Q: 4.5,
          gainVal: 0.055
        });
      }

      playPunchSwing(combo = 1) {
        // Every attempted punch makes a short air-swing; impacts have their own stronger sound.
        const pan = (Math.random() - 0.5) * 0.4;
        const heavy = combo >= 3;
        this.playNoiseBurst({
          duration: heavy ? 0.12 : 0.09,
          filterType: 'bandpass',
          startFreq: 380 + combo * 90,
          endFreq: 1900 + combo * 220,
          Q: 1.2,
          gainVal: heavy ? 0.14 : 0.105,
          attack: 0.012,
          pan
        });
        this.playNoiseBurst({
          duration: heavy ? 0.16 : 0.11,
          filterType: 'bandpass',
          startFreq: 2100,
          endFreq: 420,
          Q: 1.1,
          gainVal: heavy ? 0.11 : 0.085,
          delay: heavy ? 0.07 : 0.05,
          pan
        });
      }

      playHitImpact(heavy = false, crit = false) {
        Haptics.buzz(crit ? [38, 20, 38] : (heavy ? 32 : 18));
        const g = (crit ? 1.2 : 1) * (0.94 + Math.random() * 0.12);
        // Deep body thump
        this.playTone(heavy ? 150 : 185, heavy ? 0.26 : 0.17, 'sine', (heavy ? 0.32 : 0.25) * g, heavy ? 38 : 52, 0, 0.12);
        // Leather glove slap
        this.playNoiseBurst({
          duration: heavy ? 0.12 : 0.08,
          filterType: 'lowpass',
          startFreq: heavy ? 3200 : 2500,
          endFreq: 260,
          Q: 0.9,
          gainVal: (heavy ? 0.29 : 0.23) * g,
          wet: 0.07
        });
        // Sharp crack
        this.playNoiseBurst({
          duration: 0.04,
          filterType: 'highpass',
          startFreq: 3400,
          endFreq: 1500,
          Q: 0.7,
          gainVal: 0.16 * g
        });
        // Short mid-frequency contact gives the impact a more natural body/slap texture.
        this.playNoiseBurst({ duration: 0.055, filterType: 'bandpass',
          startFreq: heavy ? 980 : 1320, endFreq: 350, Q: 0.65,
          gainVal: 0.12 * g, delay: 0.013, pan: (Math.random() - 0.5) * 0.4 });
        if (heavy) {
          this.playTone(72, 0.34, 'triangle', 0.2 * g, 28, 0.015, 0.3);
        }
        if (crit) {
          this.playTone(1180, 0.22, 'sine', 0.05, 1500, 0.03, 0.4);
          this.playTone(1770, 0.16, 'triangle', 0.03, 2100, 0.03, 0.4);
        }
      }

      playBlock() {
        Haptics.buzz(16);
        this.playTone(240, 0.12, 'triangle', 0.13, 120, 0, 0.1);
        this.playNoiseBurst({ duration: 0.07, filterType: 'bandpass', startFreq: 1300, endFreq: 500, Q: 2.2, gainVal: 0.1 });
        this.playTone(1450, 0.1, 'square', 0.025, 1100, 0.01);
      }

      playFootstep(sprint = false) {
        const v = sprint ? 1.35 : 1;
        this.playNoiseBurst({
          duration: 0.055,
          filterType: 'lowpass',
          startFreq: 900 + Math.random() * 300,
          endFreq: 160,
          Q: 0.8,
          gainVal: 0.05 * v,
          pan: (Math.random() - 0.5) * 0.25
        });
        this.playTone(95 + Math.random() * 18, 0.06, 'sine', 0.045 * v, 55);
      }

      playLand(power = 1) {
        if (power > 0.9) Haptics.buzz(24);
        this.playTone(120, 0.16, 'sine', 0.13 * power, 42);
        this.playNoiseBurst({ duration: 0.1, filterType: 'lowpass', startFreq: 1200, endFreq: 200, Q: 0.8, gainVal: 0.1 * power });
      }

      playKnockdown() {
        Haptics.buzz([90, 40, 140]);
        this.playTone(110, 0.32, 'sine', 0.24, 30, 0, 0.3);
        this.playNoiseBurst({ duration: 0.22, filterType: 'lowpass', startFreq: 1500, endFreq: 120, Q: 0.7, gainVal: 0.2, wet: 0.25 });
        this.playTone(60, 0.5, 'triangle', 0.15, 26, 0.06, 0.3);
      }

      playCrowdCheer(intensity = 1) {
        for (let i = 0; i < 4; i++) {
          this.playNoiseBurst({
            duration: 0.9 + Math.random() * 0.5,
            filterType: 'bandpass',
            startFreq: 650 + Math.random() * 500,
            endFreq: 1100 + Math.random() * 700,
            Q: 0.7,
            gainVal: 0.04 * intensity,
            attack: 0.25,
            delay: i * 0.08,
            wet: 0.4,
            pan: (i - 1.5) * 0.4
          });
        }
        this.playVocalFormant({ pitchStart: 180, pitchEnd: 240, f1: 760, f2: 1250, duration: 0.5, gainVal: 0.03 * intensity });
      }

      playComboChime(level = 1) {
        const base = [523.25, 659.25, 783.99, 1046.5][clamp(level - 1, 0, 3)];
        this.playTone(base, 0.2, 'triangle', 0.05, base * 1.01, 0.02, 0.35);
        this.playTone(base * 1.5, 0.26, 'sine', 0.035, base * 1.51, 0.06, 0.35);
      }

      playGymClang(power = 1) {
        this.playNoiseBurst({ duration: 0.09, filterType: 'highpass', startFreq: 3800, endFreq: 2200, Q: 1.2, gainVal: 0.09 * power, wet: 0.2 });
        this.playTone(1180, 0.32, 'triangle', 0.05 * power, 1130, 0, 0.35);
        this.playTone(1760, 0.24, 'sine', 0.03 * power, 1700, 0.01, 0.35);
        this.playTone(130, 0.12, 'sine', 0.1 * power, 70);
      }

      playBagThud(power = 1) {
        this.playTone(95, 0.22, 'sine', 0.26 * power, 40, 0, 0.12);
        this.playNoiseBurst({ duration: 0.1, filterType: 'lowpass', startFreq: 2200, endFreq: 240, Q: 0.8, gainVal: 0.16 * power });
        this.playNoiseBurst({ duration: 0.22, filterType: 'bandpass', startFreq: 420, endFreq: 220, Q: 3, gainVal: 0.05 * power, delay: 0.04 });
      }

      playRopeWhip() {
        this.playNoiseBurst({ duration: 0.07, filterType: 'bandpass', startFreq: 2600, endFreq: 900, Q: 2, gainVal: 0.06 });
      }

      playCoins() {
        [1568, 2093, 2637].forEach((f, i) => this.playTone(f, 0.18, 'triangle', 0.045, f * 1.01, i * 0.06, 0.3));
      }

      playSplash(big = false) {
        this.playNoiseBurst({ duration: big ? 0.35 : 0.18, filterType: 'bandpass', startFreq: 1400, endFreq: 500, Q: 0.8, gainVal: big ? 0.12 : 0.06, wet: 0.2 });
        this.playTone(big ? 260 : 340, 0.12, 'sine', 0.05, 140, 0.02);
      }

      playReelClick() {
        for (let i = 0; i < 5; i++) {
          this.playTone(1500 + (i % 2) * 200, 0.025, 'square', 0.02, null, i * 0.05);
        }
      }

      playSizzle(dur = 0.5) {
        this.playNoiseBurst({ duration: dur, filterType: 'highpass', startFreq: 4200, endFreq: 3000, Q: 0.6, gainVal: 0.028, attack: 0.12 });
      }

      playGuitarPluck(note = 0) {
        const scale = [196, 220, 246.9, 293.7, 329.6, 392, 440, 493.9];
        const f = scale[((note % scale.length) + scale.length) % scale.length];
        this.playTone(f, 0.9, 'triangle', 0.07, f * 0.995, 0, 0.35);
        this.playTone(f * 2, 0.5, 'sine', 0.025, f * 1.99, 0, 0.35);
        this.playNoiseBurst({ duration: 0.03, filterType: 'bandpass', startFreq: 2400, endFreq: 1800, Q: 2, gainVal: 0.03 });
      }

      playLevelUp() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.playTone(f, 0.28, 'triangle', 0.06, f * 1.005, i * 0.09, 0.4));
      }

      playMotorHum(speed = 0.5) {
        this.playTone(60 + speed * 40, 0.14, 'sawtooth', 0.018, 62 + speed * 40);
      }

      playGunshot() {
        Haptics.buzz(34);
        this.playNoiseBurst({ duration: 0.22, filterType: 'lowpass', startFreq: 3200, endFreq: 300, Q: 0.7, gainVal: 0.32, wet: 0.25 });
        this.playTone(140, 0.2, 'sine', 0.22, 40, 0, 0.2);
        this.playTone(2200, 0.04, 'square', 0.03, 900);
      }

      playReloadClick() {
        this.playTone(1800, 0.03, 'square', 0.04, 1200);
        this.playTone(900, 0.05, 'square', 0.04, 500, 0.08);
        this.playNoiseBurst({ duration: 0.05, startFreq: 3000, endFreq: 1500, gainVal: 0.05, delay: 0.04 });
      }

      playWoodHit() {
        this.playTone(320, 0.08, 'triangle', 0.12, 180);
        this.playNoiseBurst({ duration: 0.07, startFreq: 1400, endFreq: 500, gainVal: 0.1 });
      }

      _stopRainAmbience() {
        if (!this.rainNodes) return;
        const { source, filter, gain } = this.rainNodes;
        this.rainNodes = null;
        this.rainSilentAt = null;
        try { source.stop(); } catch (error) { /* Already stopped. */ }
        source.disconnect();
        if (filter) filter.disconnect();
        gain.disconnect();
      }

      updateRainAmbience(intensity = 0) {
        const rain = clamp(Number(intensity) || 0, 0, 1);
        if (!GameState.audioEnabled) { this._stopRainAmbience(); return; }
        if (rain < 0.005 && !this.rainNodes) return;
        if (!this._ready()) return;

        // Replace the temporary continuous-noise bed once the actual field
        // recording has decoded. No high-pitched bursts or metallic ticks.
        if (this.rainNodes && this.rainNodes.recorded !== Boolean(this.rainBuffer)) {
          this._stopRainAmbience();
        }
        if (!this.rainNodes && rain >= 0.005) {
          const source = this.ctx.createBufferSource();
          const recorded = Boolean(this.rainBuffer);
          source.buffer = this.rainBuffer || this.noiseBuffer;
          source.loop = true;
          const gain = this.ctx.createGain();
          gain.gain.value = 0;
          let filter = null;
          if (!recorded) {
            // Quiet filtered fallback remains smooth even while the MP3 loads.
            filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 3900;
            filter.Q.value = 0.5;
            source.connect(filter);
            filter.connect(gain);
          } else {
            source.connect(gain);
          }
          this._route(gain);
          source.start();
          this.rainNodes = { source, gain, filter, recorded };
        }
        if (!this.rainNodes) return;
        const volume = Math.pow(rain, 0.7) * (this.rainNodes.recorded ? 0.62 : 0.045);
        this.rainNodes.gain.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.32);
        if (rain >= 0.005) {
          this.rainSilentAt = null;
        } else {
          if (this.rainSilentAt === null) this.rainSilentAt = this.ctx.currentTime;
          if (this.ctx.currentTime - this.rainSilentAt > 2) this._stopRainAmbience();
        }
      }

      playThunder() {
        this.playNoiseBurst({ duration: 1.9, filterType: 'lowpass', startFreq: 700, endFreq: 60, Q: 0.7, gainVal: 0.42, wet: 0.4, attack: 0.05 });
        this.playTone(55, 1.4, 'triangle', 0.2, 28, 0.05, 0.3);
      }

      playBark() {
        this.playTone(520, 0.09, 'sawtooth', 0.07, 260);
        this.playTone(380, 0.12, 'square', 0.04, 190, 0.09);
        this.playNoiseBurst({ duration: 0.08, filterType: 'bandpass', startFreq: 1800, endFreq: 900, Q: 1.2, gainVal: 0.06 });
      }

      playBlasterShot() {
        this.playTone(980, 0.14, 'sawtooth', 0.08, 220);
        this.playTone(640, 0.1, 'sine', 0.06, 160);
      }

      playVocalFormant({ pitchStart = 150, pitchEnd = 135, f1 = 680, f2 = 1150, duration = 0.22, gainVal = 0.08 }) {
        if (!this._ready()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(pitchStart, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(55, pitchEnd), now + duration);

        const filter1 = this.ctx.createBiquadFilter();
        filter1.type = 'bandpass';
        filter1.frequency.setValueAtTime(f1, now);
        filter1.Q.value = 4.2;

        const filter2 = this.ctx.createBiquadFilter();
        filter2.type = 'bandpass';
        filter2.frequency.setValueAtTime(f2, now);
        filter2.Q.value = 5.0;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(gainVal, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(filter1);
        osc.connect(filter2);
        filter1.connect(gain);
        filter2.connect(gain);
        gain.connect(this.dest);

        osc.start(now);
        osc.stop(now + duration);
      }

      // Distinct, audible "AH" and "UH" vocal timbres. A voiced harmonic source
      // passes through two vowel formants, with a soft exhalation at the attack.
      playVowelCry(vowel = 'ah', isFemale = false, strength = 1) {
        if (!this._ready()) return;
        const c = this.ctx;
        const now = c.currentTime;
        const power = clamp(Number(strength) || 1, 0.4, 1.5);
        const duration = power > 1.1 ? 0.42 : 0.3;
        const pitch = (isFemale ? 235 : 145) * (0.93 + Math.random() * 0.15);
        const osc = c.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(pitch * 1.2, now);
        osc.frequency.exponentialRampToValueAtTime(pitch * 0.76, now + duration);

        const lowpass = c.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = isFemale ? 3400 : 2700;
        const envelope = c.createGain();
        envelope.gain.setValueAtTime(0.0001, now);
        envelope.gain.linearRampToValueAtTime(0.2 * power, now + 0.032);
        envelope.gain.setValueAtTime(0.14 * power, now + duration * 0.48);
        envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(lowpass);
        // 'Ah': open throat; 'Uh': rounder, darker vowel.
        const frequencies = vowel === 'uh' ? [480, 980] : [790, 1420];
        frequencies.forEach((frequency, index) => {
          const formant = c.createBiquadFilter();
          formant.type = 'bandpass';
          formant.frequency.value = frequency * (isFemale ? 1.12 : 1);
          formant.Q.value = index === 0 ? 2.4 : 3.4;
          const branch = c.createGain();
          branch.gain.value = index === 0 ? 1 : 0.73;
          lowpass.connect(formant);
          formant.connect(branch);
          branch.connect(envelope);
        });
        const body = c.createGain();
        body.gain.value = 0.15;
        lowpass.connect(body);
        body.connect(envelope);
        this._route(envelope, (Math.random() - 0.5) * 0.23, 0.07);
        osc.start(now);
        osc.stop(now + duration + 0.02);
        this.playNoiseBurst({ duration: 0.095, filterType: 'bandpass',
          startFreq: vowel === 'ah' ? 1800 : 900, endFreq: 460,
          Q: 0.7, gainVal: 0.038 * power, delay: 0.013 });
      }

      playHeroJump(isDouble = false) {
        this.playVocalFormant({
          pitchStart: isDouble ? 195 : 155,
          pitchEnd: isDouble ? 245 : 185,
          f1: 540,
          f2: 1450,
          duration: isDouble ? 0.22 : 0.15,
          gainVal: 0.075
        });
      }

      playHeroAttackVoice(combo = 1) {
        const now = performance.now();
        if (now - this._lastHeroAttackVoice < 1400 || Math.random() > (combo >= 3 ? 0.25 : 0.14)) return;
        this._lastHeroAttackVoice = now;
        if (!this._playHumanVoice('hurt', false, combo >= 3 ? 0.70 : 0.50)) {
          this.playVowelCry(combo % 2 === 0 ? 'ah' : 'uh', false, combo >= 3 ? 0.72 : 0.45);
        }
      }

      playHeroGreet() {
        this.playVocalFormant({
          pitchStart: 150,
          pitchEnd: 205,
          f1: 660,
          f2: 1320,
          duration: 0.24,
          gainVal: 0.08
        });
      }

      playHeroHurt({ pvp = false, heavy = false, remote = false, guarded = false } = {}) {
        if (!remote && !guarded) Haptics.buzz(heavy ? [55, 25, 75] : [45, 20, 48]);
        const now = performance.now();
        const lastVoice = pvp ? (remote ? '_lastRemotePvpGrunt' : '_lastPvpGrunt') : '_lastHeroGrunt';
        const interval = pvp ? (remote ? 410 : 235) : 1100;
        if (now - this[lastVoice] < interval || (!pvp && Math.random() > 0.42)) return;
        this[lastVoice] = now;
        const strength = !pvp ? 0.85 : guarded ? 0.54 : remote ? 0.70 : heavy ? 1.44 : 1.20;
        if (!this._playHumanVoice('hurt', false, strength)) {
          const cry = pvp ? (heavy ? 'ah' : 'uh') : (Math.random() > 0.45 ? 'ah' : 'uh');
          this.playVowelCry(cry, false, strength * 0.82);
        }
      }

      playNpcVoice(mood = 'greet', isFemale = false) {
        const base = isFemale ? 235 : 145;
        if (mood === 'greet') {
          this.playVocalFormant({
            pitchStart: base,
            pitchEnd: base * 1.22,
            f1: 700,
            f2: 1280,
            duration: 0.22,
            gainVal: 0.07
          });
        } else if (mood === 'angry') {
          this.playVocalFormant({
            pitchStart: base * 1.25,
            pitchEnd: base * 0.85,
            f1: 780,
            f2: 1180,
            duration: 0.28,
            gainVal: 0.085
          });
        } else {
          this.playVocalFormant({
            pitchStart: base * 1.35,
            pitchEnd: base * 1.05,
            f1: 620,
            f2: 1420,
            duration: 0.2,
            gainVal: 0.075
          });
        }
      }

      playBump() {
        Haptics.buzz(26);
        this.playTone(115, 0.12, 'triangle', 0.09, 55);
      }

      playDoorSound(opening = true) {
        this.playTone(opening ? 240 : 320, 0.14, 'triangle', 0.06, opening ? 340 : 210);
      }

      playPickup() {
        this.playTone(540, 0.09, 'triangle', 0.08, 720);
        setTimeout(() => this.playTone(780, 0.14, 'triangle', 0.08, 980), 80);
      }

      playEatCrunch() {
        [0, 180, 360].forEach((delayMs, idx) => {
          setTimeout(() => {
            this.playNoiseBurst({
              duration: 0.09,
              filterType: 'bandpass',
              startFreq: 1100 + idx * 140,
              endFreq: 420,
              Q: 2.4,
              gainVal: 0.11
            });
            this.playTone(230 + idx * 35, 0.07, 'triangle', 0.05, 150);
          }, delayMs);
        });
        setTimeout(() => this.playTone(520, 0.16, 'sine', 0.06, 680), 540);
      }

      playDrinkSip() {
        [0, 210].forEach((delayMs, idx) => {
          setTimeout(() => {
            this.playTone(260 + idx * 45, 0.14, 'sine', 0.08, 460 + idx * 50);
            this.playNoiseBurst({
              duration: 0.1,
              filterType: 'lowpass',
              startFreq: 750,
              endFreq: 320,
              Q: 1.8,
              gainVal: 0.06
            });
          }, delayMs);
        });
        setTimeout(() => this.playTone(580, 0.18, 'triangle', 0.06, 760), 460);
      }

      playBellRing() {
        [0, 0.16].forEach((d) => {
          this.playTone(880, 1.0, 'sine', 0.11, 872, d, 0.45);
          this.playTone(1320, 0.8, 'triangle', 0.06, 1310, d, 0.45);
          this.playTone(2210, 0.55, 'sine', 0.025, 2200, d, 0.45);
          this.playTone(3140, 0.3, 'sine', 0.012, 3130, d, 0.45);
        });
      }

      playMissionComplete() {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, idx) => {
          setTimeout(() => this.playTone(f, 0.18, 'triangle', 0.09, f * 1.02), idx * 95);
        });
      }

      syncRadio(active) {
        clearInterval(this.radioTimer);
        this.radioTimer = null;
        if (!active || !GameState.audioEnabled || GameState.radioIndex === 3) return;
        const scales = [
          [261.6, 329.6, 392.0, 523.2, 392.0, 329.6],
          [220.0, 261.6, 329.6, 293.7, 392.0, 329.6],
          [196.0, 246.9, 293.7, 369.9, 293.7, 246.9]
        ];
        const seq = scales[GameState.radioIndex % scales.length];
        this.radioTimer = setInterval(() => {
          if (!GameState.inVehicle || GameState.paused || !GameState.audioEnabled || GameState.radioIndex === 3) {
            clearInterval(this.radioTimer);
            this.radioTimer = null;
            return;
          }
          const note = seq[this.radioStep % seq.length];
          this.radioStep++;
          this.playTone(note, 0.22, 'sine', 0.032);
        }, 360);
      }
    }


      return SoundEngine;
    }
  });
})(window);

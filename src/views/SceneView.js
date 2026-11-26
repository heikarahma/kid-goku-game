/* =====================================================================
   THREE.JS SCENE, CAMERA & LIGHTING VIEW (src/views/SceneView.js)
   - Manages WebGLRenderer, PerspectiveCamera, Directional/Hemisphere/Rim
     lights, Graphics Quality (HD / Lite), Lock-On Reticle, Day<->Storm
     environment lighting, and ultra-smooth Cinematic Camera
   ===================================================================== */
(function (global) {
  'use strict';

  const SceneView = {
    canvas: null,
    scene: null,
    camera: null,
    renderer: null,
    hemiLight: null,
    sunLight: null,
    rimLight: null,
    lockOnReticle: null,
    cameraLook: null,
    cameraDesiredLook: null,

    init(startY) {
      const cfg = global.Game.Config;
      const state = global.Game.Models.GameStateModel;

      this.canvas = document.getElementById('game-canvas');
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x52a7f2);
      this.scene.fog = new THREE.FogExp2(cfg.fogColorDay, 0.00072);

      this.camera = new THREE.PerspectiveCamera(
        60,
        window.innerWidth / window.innerHeight,
        0.5,
        5200
      );

      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (typeof THREE.ACESFilmicToneMapping !== 'undefined') {
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.08;
      }

      this.hemiLight = new THREE.HemisphereLight(0xdff4ff, 0x3d7234, 0.96);
      this.scene.add(this.hemiLight);

      this.sunLight = new THREE.DirectionalLight(0xfff4c8, 1.38);
      this.sunLight.position.set(160, 260, 140);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.width = 2048;
      this.sunLight.shadow.mapSize.height = 2048;
      this.sunLight.shadow.bias = -0.0004;
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 550;
      const shadowD = 120;
      this.sunLight.shadow.camera.left = -shadowD;
      this.sunLight.shadow.camera.right = shadowD;
      this.sunLight.shadow.camera.top = shadowD;
      this.sunLight.shadow.camera.bottom = -shadowD;
      this.scene.add(this.sunLight);
      this.scene.add(this.sunLight.target);

      this.rimLight = new THREE.DirectionalLight(0x7cc8ff, 0.42);
      this.rimLight.position.set(-140, 110, -160);
      this.scene.add(this.rimLight);

      // 3D Target Lock-On Reticle Ring ([Tab] Lock-On)
      this.lockOnReticle = new THREE.Mesh(
        new THREE.RingGeometry(1.4, 1.72, 24),
        new THREE.MeshBasicMaterial({
          color: 0xffd166,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92,
          depthTest: false
        })
      );
      this.lockOnReticle.visible = false;
      this.scene.add(this.lockOnReticle);

      this.cameraLook = new THREE.Vector3(0, (startY || 14) + 2.6, cfg.defaultSpawn.z);
      this.cameraDesiredLook = new THREE.Vector3();

      this.applyGraphicsQuality(state.isLiteGraphics);
      return this;
    },

    applyGraphicsQuality(isLite) {
      if (!this.renderer || !this.sunLight) return;
      this.renderer.setPixelRatio(isLite ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.75));
      this.sunLight.castShadow = !isLite;
      global.Game.Views.HudView.updateGraphicsButton(isLite);
    },

    updateEnvironmentLighting(playerPos, worldView) {
      const cfg = global.Game.Config;
      const storm = worldView.skyMat ? worldView.skyMat.uniforms.stormBlend.value : 0;
      const adv = global.Game.Models && global.Game.Models.AdventureModel;
      const night = adv ? adv.getNightFactor() : 0;
      const sunset = adv ? adv.getSunsetFactor() : 0;

      if (!this._lightCols) {
        this._lightCols = {
          fogStorm: new THREE.Color(cfg.fogColorStorm),
          fogSunset: new THREE.Color(0xe89b6d),
          fogNight: new THREE.Color(0x0c1933),
          sunStorm: new THREE.Color(0xffc94d),
          sunSunset: new THREE.Color(0xff9a52),
          sunNight: new THREE.Color(0x88b4ff)
        };
      }
      const lc = this._lightCols;

      this.scene.fog.color.setHex(cfg.fogColorDay)
        .lerp(lc.fogSunset, sunset)
        .lerp(lc.fogNight, night)
        .lerp(lc.fogStorm, storm);
      this.scene.fog.density = THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.00072, 0.00105, night),
        0.00175,
        storm
      );
      this.sunLight.color.setHex(0xfff5cf)
        .lerp(lc.sunSunset, sunset)
        .lerp(lc.sunNight, night)
        .lerp(lc.sunStorm, storm);
      const baseSunInt = THREE.MathUtils.lerp(1.32, 0.52, night);
      this.sunLight.intensity = THREE.MathUtils.lerp(baseSunInt, 0.72, storm);
      this.hemiLight.intensity = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.92, 0.46, night), 0.55, storm);

      // Keep crisp sun shadows centered around Goku
      this.sunLight.position.set(playerPos.x + 140, playerPos.y + 230, playerPos.z + 110);
      this.sunLight.target.position.copy(playerPos);
      this.sunLight.target.updateMatrixWorld();
    },

    updateCamera(dt, animTime, player, gameState, worldView, inputMove) {
      const cfg = global.Game.Config;
      const M = global.Game.Utils.Math;
      const cam = gameState.camera;
      const keys = gameState.keys;
      const kamePhase = gameState.kamePhase;
      const kameState = gameState.kameState;

      gameState.cameraShake = Math.max(0, gameState.cameraShake - dt * 1.4);
      const shakeX = (Math.random() - 0.5) * gameState.cameraShake;
      const shakeY = (Math.random() - 0.5) * gameState.cameraShake;

      const sprintHeld = gameState.isSprintHeld();
      // Wider vertical FOV on narrow portrait phones so Goku & horizon stay framed cleanly
      const portraitFovBoost = this.camera.aspect < 0.85 ? 10 : 0;
      let targetFov = 60 + portraitFovBoost;
      if (kamePhase === 'CHARGE') {
        const cp = kameState ? kameState.chargeProg : 0.5;
        targetFov = 58 + portraitFovBoost - 7 * cp;
      } else if (kamePhase === 'BLAST') {
        targetFov = 72 + portraitFovBoost;
      } else if (player.isNimbus && player.horizontalSpeed > 25) {
        targetFov = (sprintHeld ? 74 : 67) + portraitFovBoost;
      } else if (player.horizontalSpeed > 28) {
        targetFov = 65 + portraitFovBoost;
      }

      const nextFov = M.damp(this.camera.fov, targetFov, 6, dt);
      if (Math.abs(nextFov - this.camera.fov) > 0.01) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }

      if (!gameState.started) {
        // Gentle Heroic Title Orbit around Kid Goku
        const orbitAng = animTime * 0.16;
        if (!this._tmpCamDesired) {
          this._tmpCamDesired = new THREE.Vector3();
          this._tmpCamTarget = new THREE.Vector3();
        }
        const desiredCam = this._tmpCamDesired.set(
          player.pos.x + Math.sin(orbitAng) * 11.5,
          player.pos.y + 4.8,
          player.pos.z + Math.cos(orbitAng) * 11.5
        );
        this.camera.position.lerp(desiredCam, M.dampFactor(4, dt));
        this.cameraLook.lerp(
          this._tmpCamTarget.set(player.pos.x - 2.2, player.pos.y + 2.4, player.pos.z),
          M.dampFactor(5, dt)
        );
        this.camera.lookAt(this.cameraLook);
      } else if (gameState.shenron.active) {
        // Silky-smooth low-to-high cinematic tilt tracking Shenlong's emergence above Wish Modal
        const sPos = worldView.shenronGroup.position;
        if (!this._tmpDir) {
          this._tmpDir = new THREE.Vector3();
          this._tmpSide = new THREE.Vector3();
          this._tmpCamDesired = new THREE.Vector3();
        }
        const dirToShenron = this._tmpDir.subVectors(sPos, player.pos).normalize();
        const isPortrait = this.camera.aspect < 0.85;
        const u = Math.min(1, (gameState.shenron.timer || 0) / 3.2);
        const riseEase = u * u * (3 - 2 * u);
        const depPull = gameState.shenron.departing ? Math.min(1, (gameState.shenron.departTimer || 0) / 1.35) : 0;

        const sideOffset = this._tmpSide.set(-dirToShenron.z, 0, dirToShenron.x).multiplyScalar(
          (isPortrait ? 4.5 : 6.5) * (0.4 + 0.6 * riseEase)
        );
        const backDist = (isPortrait ? -7 : -5) - riseEase * 3.2 - depPull * 4;
        const desiredCam = this._tmpCamDesired
          .copy(player.pos)
          .addScaledVector(dirToShenron, backDist)
          .add(sideOffset);
        desiredCam.y = Math.max(
          worldView.getGroundHeight(desiredCam.x, desiredCam.z) + 4.0,
          sPos.y + 6.5 + riseEase * (isPortrait ? 6.5 : 9.5)
        );

        const camSpeed = 2.4 + riseEase * 1.8;
        this.camera.position.lerp(desiredCam, M.dampFactor(camSpeed, dt));
        this.camera.position.x += shakeX;
        this.camera.position.y += shakeY;
        this.cameraDesiredLook.set(
          THREE.MathUtils.lerp(player.pos.x, sPos.x, 0.72 + 0.16 * riseEase),
          sPos.y + 6.5 + riseEase * (isPortrait ? 13.5 : 14.5) + depPull * 12,
          THREE.MathUtils.lerp(player.pos.z, sPos.z, 0.72 + 0.16 * riseEase)
        );
        this.cameraLook.lerp(this.cameraDesiredLook, M.dampFactor(camSpeed + 0.6, dt));
        this.camera.lookAt(this.cameraLook);
      } else {
        // Third-Person Open World Orbit Camera with Terrain Anti-Clip
        cam.dist = M.damp(cam.dist, cam.targetDist, 9, dt);

        if (!keys.mouseDragging && inputMove.inputLen > 0.1) {
          if (gameState.joy.active && Math.abs(inputMove.moveX) > 0.22) {
            // Smooth one-handed camera follow when steering left/right on mobile thumbstick
            cam.yaw -= inputMove.moveX * dt * 1.15;
          } else if (Math.abs(inputMove.moveX) > 0.4 && Math.abs(inputMove.moveZ) < 0.3) {
            cam.yaw -= inputMove.moveX * dt * 0.45;
          }
        }

        const effectiveYaw = kamePhase !== 'NONE' ? cam.yaw + 0.38 : cam.yaw;
        const chargeZoom = kameState ? (0.94 - 0.16 * kameState.chargeProg) : 0.80;
        const effectiveDist = kamePhase === 'CHARGE'
          ? cam.dist * chargeZoom
          : (kamePhase === 'BLAST' ? cam.dist * 1.12 : cam.dist);

        const horizDist = Math.cos(cam.pitch) * effectiveDist;
        const desiredX = player.pos.x + Math.sin(effectiveYaw) * horizDist + shakeX;
        const desiredZ = player.pos.z + Math.cos(effectiveYaw) * horizDist;
        let desiredY = player.pos.y + Math.sin(cam.pitch) * effectiveDist + 2.6 + shakeY;

        const camGround = Math.max(
          worldView.waterY + 1.5,
          worldView.getTerrainHeight(desiredX, desiredZ) + 2.4
        );
        if (desiredY < camGround) desiredY = camGround;

        const camBlend = M.dampFactor(cfg.cameraSharpness, dt);
        this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, desiredX, camBlend);
        this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, desiredY, camBlend);
        this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, desiredZ, camBlend);

        this.cameraDesiredLook.set(player.pos.x, player.pos.y + 2.5, player.pos.z);
        this.cameraLook.lerp(this.cameraDesiredLook, M.dampFactor(14, dt));
        this.camera.lookAt(this.cameraLook);
      }
    },

    handleResize() {
      if (!this.camera || !this.renderer) return;
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    },

    render() {
      if (this.renderer && this.scene && this.camera) {
        this.renderer.render(this.scene, this.camera);
      }
    }
  };

  global.Game.Views.SceneView = SceneView;
})(window);

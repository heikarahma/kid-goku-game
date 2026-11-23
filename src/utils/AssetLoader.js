/* =====================================================================
   OPEN-SOURCE 3D GLB/GLTF ASSET PIPELINE (src/utils/AssetLoader.js)
   - Powered by Three.js GLTFLoader (MIT)
   - Loads cached .glb/.gltf models from assets/models/ with automatic
     shadows, scale normalization, optional collider registration, and
     graceful fallback when a model file is absent.
   ===================================================================== */
(function (global) {
  'use strict';

  const AssetLoader = {
    _loader: null,
    _cache: new Map(),

    init() {
      if (typeof THREE !== 'undefined' && typeof THREE.GLTFLoader !== 'undefined') {
        this._loader = new THREE.GLTFLoader();
      }
    },

    loadModel(url, opts = {}) {
      if (!this._loader) this.init();
      if (!this._loader) return Promise.resolve(null);

      const prepare = (gltf) => {
        const root = gltf.scene.clone(true);
        const scale = opts.scale !== undefined ? opts.scale : 1.0;
        root.scale.setScalar(scale);
        if (opts.position) root.position.copy(opts.position);
        if (opts.rotationY !== undefined) root.rotation.y = opts.rotationY;

        root.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = opts.castShadow !== false;
            obj.receiveShadow = opts.receiveShadow !== false;
          }
        });

        if (opts.scene) opts.scene.add(root);
        const world = (global.Game && global.Game.Views && global.Game.Views.WorldView) || global.WorldBuilder;
        if (opts.collider && world && world.addCylinderCollider) {
          const c = opts.collider;
          world.addCylinderCollider(c.x, c.z, c.r, c.minY, c.topY);
        }
        return root;
      };

      if (this._cache.has(url)) {
        return Promise.resolve(prepare(this._cache.get(url)));
      }

      return new Promise((resolve) => {
        this._loader.load(
          url,
          (gltf) => {
            this._cache.set(url, gltf);
            resolve(prepare(gltf));
          },
          undefined,
          () => resolve(null)
        );
      });
    }
  };

  global.Game.Utils.AssetLoader = AssetLoader;
  global.AssetPipeline = AssetLoader;
})(window);

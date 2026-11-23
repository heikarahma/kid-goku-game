/* =====================================================================
   OPEN-SOURCE 3D GLB/GLTF ASSET PIPELINE (js/asset_loader.js)
   - Powered by Three.js GLTFLoader (MIT)
   - Allows seamless drop-in of free CC0/MIT .glb models (Kenney,
     Quaternius, KayKit) from assets/models/ with automatic shadows,
     scale normalization, optional solid collider registration, and
     graceful silent fallback when a custom model file is not present.
   ===================================================================== */
(function (global) {
  'use strict';

  const AssetPipeline = {
    _loader: null,
    _cache: new Map(),

    init() {
      if (typeof THREE !== 'undefined' && typeof THREE.GLTFLoader !== 'undefined') {
        this._loader = new THREE.GLTFLoader();
      }
    },

    /**
     * Load a .glb/.gltf model (cached) and place a clone in the scene.
     * Fails gracefully if the file doesn't exist so procedural fallbacks remain intact.
     */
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
        if (opts.collider && global.WorldBuilder && global.WorldBuilder.addCylinderCollider) {
          const c = opts.collider;
          global.WorldBuilder.addCylinderCollider(c.x, c.z, c.r, c.minY, c.topY);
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
          () => resolve(null) // Silent graceful fallback
        );
      });
    }
  };

  global.AssetPipeline = AssetPipeline;
})(window);

/* =====================================================================
   SHARED BLENDER GLB ASSET LOADER & CACHE (src/utils/GlbAssetLoader.js)
   - Caches one Promise<THREE.Group> template per .glb URL via THREE.GLTFLoader
   - Converts PBR MeshStandardMaterial -> bright anime MeshPhongMaterial
     (prevents dark metallic rendering when no environment cubemap is set)
   - Clones cached hierarchy per spawn (with optional uniqueMaterials for
     per-unit hit-flash), preserving named articulation pivots
   - Falls back cleanly in file:// or headless Node environments
   ===================================================================== */
(function (global) {
  'use strict';

  const _templateCache = new Map();
  const _geomCache = new Map();
  let _gltfLoader = null;

  function _isFileProtocol() {
    return typeof window !== 'undefined' && window.location && window.location.protocol === 'file:';
  }

  function _hasOfflineData(url) {
    return typeof window !== 'undefined'
      && window.BLENDER_GLB_DATA
      && typeof window.BLENDER_GLB_DATA[url] === 'string';
  }

  function canLoad() {
    return typeof THREE !== 'undefined'
      && typeof THREE.GLTFLoader === 'function'
      && typeof window !== 'undefined'
      && window.location
      && (!_isFileProtocol() || (window.BLENDER_GLB_DATA && Object.keys(window.BLENDER_GLB_DATA).length > 0));
  }

  function _decodeBase64Buffer(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  }

  function _parseOffline(url, options, resolve) {
    if (!_hasOfflineData(url) || typeof _gltfLoader.parse !== 'function') {
      resolve(null);
      return;
    }
    try {
      const buf = _decodeBase64Buffer(window.BLENDER_GLB_DATA[url]);
      _gltfLoader.parse(
        buf,
        '',
        (gltf) => {
          const root = gltf && gltf.scene ? gltf.scene : null;
          if (!root) {
            resolve(null);
            return;
          }
          convertMaterials(root, options);
          resolve(root);
        },
        () => resolve(null)
      );
    } catch (e) {
      resolve(null);
    }
  }

  function _toPhongMaterial(orig, opts) {
    if (!orig) return orig;
    const col = orig.color ? orig.color.clone() : new THREE.Color(0xffffff);
    const rough = typeof orig.roughness === 'number' ? orig.roughness : 0.6;
    const shininess = Math.max(8, Math.min(140, (1 - rough) * 110));
    const em = orig.emissive ? orig.emissive.clone() : new THREE.Color(0x000000);
    const hasEmissive = em.r > 0.001 || em.g > 0.001 || em.b > 0.001;

    return new THREE.MeshPhongMaterial({
      name: orig.name || '',
      color: col,
      map: orig.map || null,
      emissive: em,
      emissiveIntensity: hasEmissive ? (orig.emissiveIntensity !== undefined ? orig.emissiveIntensity : 0.85) : 0,
      shininess: shininess,
      specular: new THREE.Color(rough < 0.35 ? 0x999999 : 0x222222),
      transparent: !!orig.transparent || (orig.opacity !== undefined && orig.opacity < 0.999),
      opacity: orig.opacity !== undefined ? orig.opacity : 1.0,
      side: orig.side !== undefined ? orig.side : THREE.FrontSide,
      skinning: !!(opts && opts.skinning)
    });
  }

  function convertMaterials(root, opts) {
    const castShadow = !opts || opts.castShadow !== false;
    const receiveShadow = !opts || opts.receiveShadow !== false;
    const collected = [];

    root.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      child.castShadow = castShadow;
      child.receiveShadow = receiveShadow;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      const converted = mats.map((m) => {
        const phong = _toPhongMaterial(m, { skinning: !!child.isSkinnedMesh });
        collected.push(phong);
        return phong;
      });
      child.material = Array.isArray(child.material) ? converted : converted[0];
    });
    return collected;
  }

  function _cloneWithMaterials(template, uniqueMaterials) {
    const clone = template.clone(true);
    const materials = [];
    const seen = new Set();

    clone.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      if (Array.isArray(child.material)) {
        const list = child.material.map((m) => {
          const mat = uniqueMaterials ? m.clone() : m;
          if (!seen.has(mat)) {
            seen.add(mat);
            materials.push(mat);
          }
          return mat;
        });
        child.material = list;
      } else {
        const mat = uniqueMaterials ? child.material.clone() : child.material;
        if (!seen.has(mat)) {
          seen.add(mat);
          materials.push(mat);
        }
        child.material = mat;
      }
    });

    return { model: clone, materials };
  }

  function load(url, opts) {
    if (!canLoad() || !url) return Promise.resolve(null);
    const options = opts || {};

    let promise = _templateCache.get(url);
    if (!promise) {
      if (!_gltfLoader) _gltfLoader = new THREE.GLTFLoader();
      promise = new Promise((resolve) => {
        if (_isFileProtocol()) {
          _parseOffline(url, options, resolve);
          return;
        }
        _gltfLoader.load(
          url,
          (gltf) => {
            const root = gltf && gltf.scene ? gltf.scene : null;
            if (!root) {
              resolve(null);
              return;
            }
            convertMaterials(root, options);
            resolve(root);
          },
          undefined,
          () => _parseOffline(url, options, resolve)
        );
      });
      _templateCache.set(url, promise);
    }

    return promise.then((template) => {
      if (!template) return null;
      return _cloneWithMaterials(template, !!options.uniqueMaterials);
    });
  }

  function loadGeometry(url) {
    if (!canLoad() || !url) return Promise.resolve(null);
    let promise = _geomCache.get(url);
    if (!promise) {
      promise = load(url).then((res) => {
        if (!res || !res.model) return null;
        let found = null;
        res.model.updateMatrixWorld(true);
        res.model.traverse((child) => {
          if (!found && child.isMesh && child.geometry) {
            const g = child.geometry.clone();
            g.applyMatrix4(child.matrixWorld);
            found = g;
          }
        });
        return found;
      });
      _geomCache.set(url, promise);
    }
    return promise;
  }

  function attach(url, parentGroup, opts) {
    if (!parentGroup) return Promise.resolve(null);
    const options = opts || {};
    return load(url, options).then((res) => {
      if (!res || !res.model) return null;
      const model = res.model;
      if (options.position) model.position.copy(options.position);
      if (options.rotation) model.rotation.copy(options.rotation);
      if (options.scale !== undefined) {
        if (typeof options.scale === 'number') model.scale.setScalar(options.scale);
        else model.scale.copy(options.scale);
      }

      if (options.fallbackNodes) {
        const nodes = Array.isArray(options.fallbackNodes) ? options.fallbackNodes : [options.fallbackNodes];
        for (let i = 0; i < nodes.length; i++) {
          if (nodes[i]) nodes[i].visible = false;
        }
      }

      parentGroup.add(model);
      if (typeof options.onLoaded === 'function') {
        options.onLoaded(model, res.materials);
      }
      return res;
    });
  }

  global.Game = global.Game || {};
  global.Game.Utils = global.Game.Utils || {};
  global.Game.Utils.GlbAssetLoader = {
    canLoad,
    convertMaterials,
    load,
    loadGeometry,
    attach
  };
})(typeof window !== 'undefined' ? window : globalThis);

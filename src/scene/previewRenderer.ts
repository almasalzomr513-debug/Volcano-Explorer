import * as THREE from 'three';
import { VOLCANO_DATA, VOLCANO_ORDER } from '../data/volcanoes';
import type { VolcanoType } from '../types/volcano';
import { createTextureBundle } from './textures';
import { buildVolcanoModel } from './volcanoBuilder';
import {
  createConfiguredRenderer,
  setupStudioEnvironment,
  setupVolcanoLighting,
} from './webglUtils';

const previewCache: Partial<Record<VolcanoType, string>> = {};
let pendingPromise: Promise<Record<VolcanoType, string>> | null = null;

/**
 * Generates crisp real 3D rendered previews of all four procedural volcano models
 * using a single short-lived offscreen WebGLRenderer so we never hit browser
 * WebGL context limits on the homepage cards.
 */
export function renderVolcanoPreviews(): Promise<Record<VolcanoType, string>> {
  if (
    previewCache.shield &&
    previewCache.composite &&
    previewCache.cinder &&
    previewCache.dome
  ) {
    return Promise.resolve(previewCache as Record<VolcanoType, string>);
  }
  if (pendingPromise) return pendingPromise;

  pendingPromise = new Promise((resolve) => {
    window.setTimeout(() => {
      try {
        const width = 640;
        const height = 420;
        const renderer = createConfiguredRenderer({ preserveDrawingBuffer: true });
        renderer.setSize(width, height, false);
        renderer.setPixelRatio(1);

        const textures = createTextureBundle(renderer);

        VOLCANO_ORDER.forEach((type) => {
          const def = VOLCANO_DATA[type];
          const scene = new THREE.Scene();
          const disposeEnv = setupStudioEnvironment(renderer, scene);
          const rig = setupVolcanoLighting(scene);
          rig.craterGlow.intensity = 6.2;

          const volcano = buildVolcanoModel(type, textures);
          volcano.setViewMode('exterior');
          volcano.updateVisuals(1.2, 0, false, 0, null);
          scene.add(volcano.group);

          const camera = new THREE.PerspectiveCamera(38, width / height, 0.2, 80);
          camera.position.set(...def.cameraConfig.defaultPos);
          camera.position.multiplyScalar(0.92);
          camera.lookAt(...def.cameraConfig.target);

          renderer.render(scene, camera);
          previewCache[type] = renderer.domElement.toDataURL('image/jpeg', 0.88);

          scene.remove(volcano.group);
          volcano.dispose();
          disposeEnv();
        });

        textures.dispose();
        renderer.dispose();
      } catch {
        // Fallback gracefully if WebGL is unavailable in an environment
      }
      resolve(previewCache as Record<VolcanoType, string>);
    }, 30);
  });

  return pendingPromise;
}

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const isSoftwareGl: boolean = (() => {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

export function createConfiguredRenderer(options?: {
  alpha?: boolean;
  preserveDrawingBuffer?: boolean;
}): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    alpha: options?.alpha ?? false,
    preserveDrawingBuffer: options?.preserveDrawingBuffer ?? false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}

export function setupStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
): () => void {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  return () => {
    envTarget.dispose();
  };
}

export interface VolcanoLightRig {
  keyLight: THREE.DirectionalLight;
  fillLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  craterGlow: THREE.PointLight;
  chamberGlow: THREE.PointLight;
}

export function setupVolcanoLighting(scene: THREE.Scene): VolcanoLightRig {
  // Horizon-matched dark volcanic slate fog & background
  const bgHex = 0x0b0e14;
  scene.background = new THREE.Color(bgHex);
  scene.fog = new THREE.FogExp2(bgHex, 0.022);

  // Cool sky / warm volcanic ground fill
  const fillLight = new THREE.HemisphereLight(0x88a4cc, 0x4b2a1c, 0.95);
  fillLight.position.set(0, 22, 0);
  scene.add(fillLight);

  // Warm key light with crisp tight orthographic shadow bounds
  const keyLight = new THREE.DirectionalLight(0xfff0dc, 2.15);
  keyLight.position.set(11, 14, 10);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 40;
  keyLight.shadow.camera.left = -10;
  keyLight.shadow.camera.right = 10;
  keyLight.shadow.camera.top = 10;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);

  // Cool blue-steel rim backlight to separate volcanic silhouette from obsidian sky
  const rimLight = new THREE.DirectionalLight(0x7ca7e6, 0.95);
  rimLight.position.set(-10, 8, -11);
  scene.add(rimLight);

  // Warm incandescent crater point light (intensified during eruption)
  const craterGlow = new THREE.PointLight(0xff6b1a, 4.5, 16, 1.5);
  craterGlow.position.set(0, 3.2, 0);
  scene.add(craterGlow);

  // Subtle internal magma chamber light (boosted in cutaway/interior views)
  const chamberGlow = new THREE.PointLight(0xff5500, 3.2, 12, 1.6);
  chamberGlow.position.set(0, -1.0, 0.8);
  scene.add(chamberGlow);

  return { keyLight, fillLight, rimLight, craterGlow, chamberGlow };
}

export function scheduleAfterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  setTimerId: (id: number) => void,
): void {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (!gl || typeof gl.fenceSync !== 'function') {
    setTimerId(window.setTimeout(cb, 80));
    return;
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      setTimerId(window.setTimeout(poll, 5));
    } else {
      if (sync) gl.deleteSync(sync);
      setTimerId(window.setTimeout(cb, 80));
    }
  };
  setTimerId(window.setTimeout(poll, 5));
}

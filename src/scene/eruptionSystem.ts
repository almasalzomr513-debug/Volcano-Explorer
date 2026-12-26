import * as THREE from 'three';
import type { VolcanoType } from '../types/volcano';
import type { TextureBundle } from './textures';
import type { VolcanoProfileConfig } from './volcanoBuilder';

interface ParticleState {
  age: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
  active: boolean;
  seed: number;
}

export interface EruptionSystem {
  group: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    isEmitting: boolean,
    progress: number,
    intensity: number,
  ) => void;
  reset: () => void;
  dispose: () => void;
}

const SMOKE_COUNT = 160;
const EMBER_COUNT = 190;
const FLOW_BEAD_COUNT = 110;

export function createEruptionSystem(
  type: VolcanoType,
  profile: VolcanoProfileConfig,
  craterCenter: THREE.Vector3,
  textures: TextureBundle,
): EruptionSystem {
  const group = new THREE.Group();
  group.name = `eruption-${type}`;

  // ── 1. SMOKE / ASH PLUME PARTICLES ──
  const smokePos = new Float32Array(SMOKE_COUNT * 3);
  const smokeCol = new Float32Array(SMOKE_COUNT * 3);
  const smokeState: ParticleState[] = [];

  for (let i = 0; i < SMOKE_COUNT; i++) {
    smokePos[i * 3 + 1] = -999;
    smokeCol[i * 3] = 0.35;
    smokeCol[i * 3 + 1] = 0.34;
    smokeCol[i * 3 + 2] = 0.36;
    smokeState.push({
      age: Math.random() * 6,
      life: 3 + Math.random() * 3,
      vx: 0,
      vy: 0,
      vz: 0,
      active: false,
      seed: Math.random() * Math.PI * 2,
    });
  }

  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  smokeGeo.setAttribute('color', new THREE.BufferAttribute(smokeCol, 3));
  const smokeMat = new THREE.PointsMaterial({
    map: textures.smokeSprite,
    size: type === 'composite' ? 2.85 : type === 'cinder' ? 1.55 : type === 'dome' ? 1.25 : 1.05,
    vertexColors: true,
    transparent: true,
    opacity: type === 'composite' ? 0.68 : type === 'cinder' ? 0.56 : type === 'dome' ? 0.36 : 0.28,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const smokePoints = new THREE.Points(smokeGeo, smokeMat);
  smokePoints.frustumCulled = false;
  group.add(smokePoints);

  // ── 2. INCANDESCENT EMBER / PYROCLASTIC BOMB PARTICLES ──
  const emberPos = new Float32Array(EMBER_COUNT * 3);
  const emberCol = new Float32Array(EMBER_COUNT * 3);
  const emberState: ParticleState[] = [];

  for (let i = 0; i < EMBER_COUNT; i++) {
    emberPos[i * 3 + 1] = -999;
    emberCol[i * 3] = 1;
    emberCol[i * 3 + 1] = 0.55;
    emberCol[i * 3 + 2] = 0.1;
    emberState.push({
      age: Math.random() * 3,
      life: 1.4 + Math.random() * 1.4,
      vx: 0,
      vy: 0,
      vz: 0,
      active: false,
      seed: Math.random() * Math.PI * 2,
    });
  }

  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('color', new THREE.BufferAttribute(emberCol, 3));
  const emberMat = new THREE.PointsMaterial({
    map: textures.emberSprite,
    size: type === 'composite' ? 0.52 : type === 'cinder' ? 0.44 : type === 'shield' ? 0.32 : 0.28,
    vertexColors: true,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.frustumCulled = false;
  group.add(emberPoints);

  // ── 3. SURFACE LAVA FLOW BEADS (vividly illustrates fluid vs viscous flow!) ──
  const beadPos = new Float32Array(FLOW_BEAD_COUNT * 3);
  const beadCol = new Float32Array(FLOW_BEAD_COUNT * 3);
  const beadAngleIndex = new Uint8Array(FLOW_BEAD_COUNT);
  const beadProgress = new Float32Array(FLOW_BEAD_COUNT);
  const beadSpeed = new Float32Array(FLOW_BEAD_COUNT);

  for (let i = 0; i < FLOW_BEAD_COUNT; i++) {
    beadPos[i * 3 + 1] = -999;
    beadCol[i * 3] = 1;
    beadCol[i * 3 + 1] = 0.42;
    beadCol[i * 3 + 2] = 0.05;
    beadAngleIndex[i] = i % Math.max(1, profile.lavaAngles.length);
    beadProgress[i] = Math.random();
    beadSpeed[i] =
      type === 'shield'
        ? 0.14 + Math.random() * 0.09 // Fast fluid rivers
        : type === 'composite'
          ? 0.09 + Math.random() * 0.06
          : type === 'cinder'
            ? 0.11 + Math.random() * 0.07
            : 0.028 + Math.random() * 0.018; // Very slow viscous extrusion!
  }

  const beadGeo = new THREE.BufferGeometry();
  beadGeo.setAttribute('position', new THREE.BufferAttribute(beadPos, 3));
  beadGeo.setAttribute('color', new THREE.BufferAttribute(beadCol, 3));
  const beadMat = new THREE.PointsMaterial({
    map: textures.emberSprite,
    size: type === 'shield' ? 0.48 : type === 'dome' ? 0.56 : 0.36,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const beadPoints = new THREE.Points(beadGeo, beadMat);
  beadPoints.frustumCulled = false;
  group.add(beadPoints);

  // Subtle ambient crater steam even when idle (gentle realism)
  const spawnSmoke = (i: number, isIdle: boolean) => {
    const s = smokeState[i];
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * profile.craterRadius * 0.48;
    smokePos[i * 3] = craterCenter.x + Math.cos(angle) * rad;
    smokePos[i * 3 + 1] = craterCenter.y + 0.05;
    smokePos[i * 3 + 2] = craterCenter.z + Math.sin(angle) * rad;
    s.age = 0;
    s.active = true;

    if (isIdle) {
      s.life = 2.8 + Math.random() * 2.2;
      s.vx = (Math.random() - 0.5) * 0.25;
      s.vy = 0.65 + Math.random() * 0.45;
      s.vz = (Math.random() - 0.5) * 0.25;
    } else if (type === 'composite') {
      // Towering expanding Plinian column
      s.life = 4.2 + Math.random() * 2.8;
      s.vx = (Math.random() - 0.5) * 0.85;
      s.vy = 2.7 + Math.random() * 1.9;
      s.vz = (Math.random() - 0.5) * 0.85;
    } else if (type === 'cinder') {
      // Compact dark puffing plume
      s.life = 2.8 + Math.random() * 1.8;
      s.vx = (Math.random() - 0.5) * 0.65;
      s.vy = 1.65 + Math.random() * 1.1;
      s.vz = (Math.random() - 0.5) * 0.65;
    } else if (type === 'dome') {
      // Thin lazy steam rising from dome cracks
      s.life = 3.2 + Math.random() * 2.2;
      s.vx = (Math.random() - 0.5) * 0.35;
      s.vy = 0.72 + Math.random() * 0.5;
      s.vz = (Math.random() - 0.5) * 0.35;
    } else {
      // Shield: sparse light steam/gas wisps
      s.life = 2.5 + Math.random() * 2.0;
      s.vx = (Math.random() - 0.5) * 0.45;
      s.vy = 0.9 + Math.random() * 0.6;
      s.vz = (Math.random() - 0.5) * 0.45;
    }
  };

  const spawnEmber = (i: number) => {
    const s = emberState[i];
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * profile.craterRadius * 0.42;
    emberPos[i * 3] = craterCenter.x + Math.cos(angle) * rad;
    emberPos[i * 3 + 1] = craterCenter.y + 0.08;
    emberPos[i * 3 + 2] = craterCenter.z + Math.sin(angle) * rad;
    s.age = 0;
    s.active = true;

    if (type === 'composite') {
      const speedH = 1.1 + Math.random() * 2.6;
      s.life = 1.9 + Math.random() * 1.4;
      s.vx = Math.cos(angle) * speedH;
      s.vy = 4.6 + Math.random() * 3.8;
      s.vz = Math.sin(angle) * speedH;
    } else if (type === 'cinder') {
      const speedH = 0.65 + Math.random() * 1.65;
      s.life = 1.35 + Math.random() * 0.95;
      s.vx = Math.cos(angle) * speedH;
      s.vy = 2.9 + Math.random() * 2.5;
      s.vz = Math.sin(angle) * speedH;
    } else if (type === 'shield') {
      // Moderate low Hawaiian lava fountain
      const speedH = 0.45 + Math.random() * 1.05;
      s.life = 1.0 + Math.random() * 0.7;
      s.vx = Math.cos(angle) * speedH;
      s.vy = 1.9 + Math.random() * 1.4;
      s.vz = Math.sin(angle) * speedH;
    } else {
      // Dome: occasional glowing spalling rocks tumbling down steep flanks
      const rimR = 0.6 + Math.random() * 0.9;
      emberPos[i * 3] = Math.cos(angle) * rimR;
      emberPos[i * 3 + 1] = 1.45 + Math.random() * 0.9;
      emberPos[i * 3 + 2] = Math.sin(angle) * rimR;
      s.life = 1.6 + Math.random() * 1.2;
      s.vx = Math.cos(angle) * (0.4 + Math.random() * 0.65);
      s.vy = 0.35 + Math.random() * 0.55;
      s.vz = Math.sin(angle) * (0.4 + Math.random() * 0.65);
    }
  };

  const reset = () => {
    for (let i = 0; i < SMOKE_COUNT; i++) {
      smokeState[i].active = false;
      smokePos[i * 3 + 1] = -999;
    }
    for (let i = 0; i < EMBER_COUNT; i++) {
      emberState[i].active = false;
      emberPos[i * 3 + 1] = -999;
    }
    for (let i = 0; i < FLOW_BEAD_COUNT; i++) {
      beadPos[i * 3 + 1] = -999;
      beadProgress[i] = Math.random();
    }
    smokeGeo.attributes.position.needsUpdate = true;
    smokeGeo.attributes.color.needsUpdate = true;
    emberGeo.attributes.position.needsUpdate = true;
    emberGeo.attributes.color.needsUpdate = true;
    beadGeo.attributes.position.needsUpdate = true;
  };

  const update = (
    dt: number,
    elapsed: number,
    isEmitting: boolean,
    progress: number,
    intensity: number,
  ) => {
    const clampedDt = Math.min(0.08, Math.max(0.001, dt));

    // Cinder cone rhythmic Strombolian bursts
    const burstFactor =
      type === 'cinder' && isEmitting
        ? 0.45 + 0.55 * Math.max(0, Math.sin(elapsed * 2.8))
        : 1.0;

    // 1. Update smoke / ash plume
    const activeSmokeBudget = isEmitting
      ? Math.round(
          SMOKE_COUNT *
            (type === 'composite' ? 1 : type === 'cinder' ? 0.68 : type === 'dome' ? 0.38 : 0.3),
        )
      : 16; // gentle idle crater steam

    for (let i = 0; i < SMOKE_COUNT; i++) {
      const s = smokeState[i];
      if (!s.active) {
        if (i < activeSmokeBudget && Math.random() < (isEmitting ? 0.14 : 0.04)) {
          spawnSmoke(i, !isEmitting);
        }
        continue;
      }
      s.age += clampedDt;
      if (s.age >= s.life) {
        if (i < activeSmokeBudget && (isEmitting || Math.random() < 0.35)) {
          spawnSmoke(i, !isEmitting);
        } else {
          s.active = false;
          smokePos[i * 3 + 1] = -999;
          continue;
        }
      }
      const lifeRatio = s.age / s.life;
      const spread =
        type === 'composite' && lifeRatio > 0.55 ? 2.6 : 0.55 + lifeRatio * 0.8;
      smokePos[i * 3] += (s.vx * spread + Math.sin(elapsed + s.seed) * 0.25) * clampedDt;
      smokePos[i * 3 + 1] += s.vy * (1 - lifeRatio * (type === 'composite' ? 0.42 : 0.55)) * clampedDt;
      smokePos[i * 3 + 2] += (s.vz * spread + Math.cos(elapsed * 0.8 + s.seed) * 0.25) * clampedDt;

      // Color gradient: hot glowing base -> dark volcanic ash -> lighter high cloud
      const baseGlow = isEmitting && lifeRatio < 0.24 ? (1 - lifeRatio / 0.24) * intensity : 0;
      const ashTone = type === 'composite' ? 0.24 + lifeRatio * 0.18 : type === 'cinder' ? 0.22 + lifeRatio * 0.16 : 0.52;
      smokeCol[i * 3] = Math.min(1, ashTone + baseGlow * 0.72);
      smokeCol[i * 3 + 1] = Math.min(1, ashTone * 0.94 + baseGlow * 0.26);
      smokeCol[i * 3 + 2] = Math.min(1, ashTone * 0.98 + baseGlow * 0.05);
    }
    smokeGeo.attributes.position.needsUpdate = true;
    smokeGeo.attributes.color.needsUpdate = true;

    // 2. Update incandescent embers / volcanic bombs
    const activeEmberBudget = isEmitting
      ? Math.round(
          EMBER_COUNT *
            (type === 'composite' ? 1.0 : type === 'cinder' ? 0.78 : type === 'shield' ? 0.52 : 0.24) *
            burstFactor,
        )
      : 0;
    const gravity = type === 'composite' ? 5.6 : type === 'cinder' ? 6.2 : type === 'shield' ? 5.8 : 4.2;

    for (let i = 0; i < EMBER_COUNT; i++) {
      const s = emberState[i];
      if (!s.active) {
        if (i < activeEmberBudget && Math.random() < 0.18) {
          spawnEmber(i);
        }
        continue;
      }
      s.age += clampedDt;
      if (s.age >= s.life || emberPos[i * 3 + 1] < 0) {
        if (i < activeEmberBudget) {
          spawnEmber(i);
        } else {
          s.active = false;
          emberPos[i * 3 + 1] = -999;
          continue;
        }
      }
      s.vy -= gravity * clampedDt;
      emberPos[i * 3] += s.vx * clampedDt;
      emberPos[i * 3 + 1] += s.vy * clampedDt;
      emberPos[i * 3 + 2] += s.vz * clampedDt;

      const lifeRatio = s.age / s.life;
      emberCol[i * 3] = 1.0 - lifeRatio * 0.25;
      emberCol[i * 3 + 1] = Math.max(0.05, 0.72 * (1 - lifeRatio * 0.9));
      emberCol[i * 3 + 2] = Math.max(0.0, 0.22 * (1 - lifeRatio * 1.3));
    }
    emberGeo.attributes.position.needsUpdate = true;
    emberGeo.attributes.color.needsUpdate = true;

    // 3. Update glowing lava flow beads hugging exact volcanic slopes
    const maxFlowFraction =
      type === 'shield' ? 0.93 : type === 'composite' ? 0.58 : type === 'cinder' ? 0.42 : 0.44;
    const activeBeads = isEmitting
      ? Math.round(
          FLOW_BEAD_COUNT *
            (type === 'shield' ? 1.0 : type === 'dome' ? 0.48 : type === 'composite' ? 0.55 : 0.42),
        )
      : 0;

    for (let i = 0; i < FLOW_BEAD_COUNT; i++) {
      if (i >= activeBeads) {
        beadPos[i * 3 + 1] = -999;
        continue;
      }
      beadProgress[i] = (beadProgress[i] + beadSpeed[i] * clampedDt * (0.65 + progress * 0.65)) % 1;
      const t = beadProgress[i];
      const baseAngle = profile.lavaAngles[beadAngleIndex[i]] ?? 0;
      const wiggle = Math.sin(t * Math.PI * 2.5 + baseAngle * 2) * 0.09 * t;
      const th = baseAngle + wiggle;
      const startR = profile.craterRadius * 0.68;
      const endR = profile.maxRadius * maxFlowFraction;
      const r = THREE.MathUtils.lerp(startR, endR, t);
      const y = profile.heightAt(r, th) + 0.14;
      beadPos[i * 3] = Math.cos(th) * r;
      beadPos[i * 3 + 1] = y;
      beadPos[i * 3 + 2] = Math.sin(th) * r;

      beadCol[i * 3] = 1.0;
      beadCol[i * 3 + 1] = 0.68 - t * 0.48;
      beadCol[i * 3 + 2] = 0.16 * (1 - t);
    }
    beadGeo.attributes.position.needsUpdate = true;
    beadGeo.attributes.color.needsUpdate = true;
  };

  return {
    group,
    update,
    reset,
    dispose: () => {
      smokeGeo.dispose();
      smokeMat.dispose();
      emberGeo.dispose();
      emberMat.dispose();
      beadGeo.dispose();
      beadMat.dispose();
    },
  };
}

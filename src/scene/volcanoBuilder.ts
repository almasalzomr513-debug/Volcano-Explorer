import * as THREE from 'three';
import { VOLCANO_DATA } from '../data/volcanoes';
import type { InternalPartId, ViewMode, VolcanoType } from '../types/volcano';
import type { TextureBundle } from './textures';

export interface VolcanoProfileConfig {
  maxRadius: number;
  peakHeight: number;
  craterRadius: number;
  craterDepth: number;
  baseY: number;
  cutStartAngle: number; // radians where the cutaway gap starts
  cutGapAngle: number; // angular width of the missing wedge (open facing camera)
  heightAt: (r: number, theta: number) => number;
  colorAt: (r: number, y: number, theta: number, out: THREE.Color) => THREE.Color;
  lavaAngles: number[];
  secondaryConduitAngles: number[];
  chamberScale: [number, number, number];
  chamberY: number;
  conduitRadiusBottom: number;
  conduitRadiusTop: number;
}

function ridgeNoise(theta: number, freq: number, phase: number): number {
  return Math.sin(theta * freq + phase) * 0.5 + Math.cos(theta * (freq * 1.7) - phase * 0.6) * 0.5;
}

function getProfileConfig(type: VolcanoType): VolcanoProfileConfig {
  // Default camera sits around (+X, +Z) ~ angle 0.8 rad (45°). Place the cutaway wedge centered right around 0.82 rad!
  const cutGapAngle = Math.PI * 0.58; // ~104° open wedge facing viewer
  const cutStartAngle = 0.82 + cutGapAngle / 2;

  if (type === 'shield') {
    const maxRadius = 6.9;
    const peakHeight = 2.25;
    const craterRadius = 1.05;
    const craterDepth = 0.34;
    return {
      maxRadius,
      peakHeight,
      craterRadius,
      craterDepth,
      baseY: -2.05,
      cutStartAngle,
      cutGapAngle,
      heightAt: (r, theta) => {
        const rn = r / maxRadius;
        if (rn >= 1) return 0;
        // Broad gentle convex shield curve
        let h = peakHeight * Math.pow(Math.max(0, 1 - rn * rn), 1.38);
        // Subtle basaltic flow lobes radiating outward
        const lobe = ridgeNoise(theta, 5, 0.7) * 0.08 + ridgeNoise(theta, 11, 2.1) * 0.035;
        h += lobe * Math.sin(rn * Math.PI) * (1 - rn * 0.35);
        // Broad shallow summit caldera
        if (r < craterRadius) {
          const cn = r / craterRadius;
          h -= craterDepth * (1 - Math.pow(cn, 2.4));
        }
        return Math.max(0, h);
      },
      colorAt: (r, y, theta, out) => {
        const rn = r / maxRadius;
        const n = ridgeNoise(theta, 7, 1.1) * 0.04;
        // Deep oceanic basalt charcoal with faint warm oxidized bronze-brown flow ribs
        const warmFlow = Math.max(0, ridgeNoise(theta, 4, 0.4)) * (1 - rn) * 0.14;
        out.setRGB(
          0.19 + warmFlow * 0.85 + y * 0.025 + n,
          0.18 + warmFlow * 0.38 + y * 0.022 + n,
          0.20 + y * 0.02 + n,
        );
        return out;
      },
      lavaAngles: [0.18, 2.05, 3.85, 5.2],
      secondaryConduitAngles: [2.35, -0.55],
      chamberScale: [2.15, 0.72, 1.75],
      chamberY: -1.25,
      conduitRadiusBottom: 0.34,
      conduitRadiusTop: 0.24,
    };
  }

  if (type === 'composite') {
    const maxRadius = 5.1;
    const peakHeight = 5.35;
    const craterRadius = 0.62;
    const craterDepth = 0.58;
    return {
      maxRadius,
      peakHeight,
      craterRadius,
      craterDepth,
      baseY: -2.15,
      cutStartAngle,
      cutGapAngle,
      heightAt: (r, theta) => {
        const rn = r / maxRadius;
        if (rn >= 1) return 0;
        // Tall iconic concave stratovolcano silhouette
        let h = peakHeight * Math.pow(Math.max(0, 1 - rn), 1.65) * (1 + 0.22 * rn);
        // Sculpted radial gullies and erosional ribs
        const gully =
          ridgeNoise(theta, 8, 0.5) * 0.16 +
          ridgeNoise(theta, 15, 1.9) * 0.075 +
          Math.sin(rn * 18) * 0.03;
        h += gully * Math.sin(Math.pow(rn, 0.75) * Math.PI) * 0.85;
        // Sharp summit crater rim
        if (r < craterRadius) {
          const cn = r / craterRadius;
          h -= craterDepth * (1 - Math.pow(cn, 2.0));
        }
        return Math.max(0, h);
      },
      colorAt: (r, y, theta, out) => {
        const hn = y / peakHeight;
        const rn = r / maxRadius;
        const gullyShade = ridgeNoise(theta, 8, 0.5) * 0.06;
        if (hn > 0.72) {
          // Pale ash/snow dusting near the upper flanks (leaving dark rock inside crater)
          const t = Math.min(1, (hn - 0.72) / 0.22);
          const craterMask = r < craterRadius * 1.05 ? 0.18 : 1;
          const mix = t * craterMask * (0.72 + gullyShade * 2.2);
          out.setRGB(
            THREE.MathUtils.lerp(0.29, 0.76, mix),
            THREE.MathUtils.lerp(0.27, 0.77, mix),
            THREE.MathUtils.lerp(0.30, 0.80, mix),
          );
        } else {
          // Andesite slate rock blending into warm dark volcanic ash lower down
          out.setRGB(
            0.22 + (1 - rn) * 0.09 + gullyShade,
            0.21 + (1 - rn) * 0.07 + gullyShade,
            0.23 + (1 - rn) * 0.07 + gullyShade,
          );
        }
        return out;
      },
      lavaAngles: [2.25, 3.65, 5.05],
      secondaryConduitAngles: [2.55, -0.45],
      chamberScale: [1.55, 0.82, 1.45],
      chamberY: -1.32,
      conduitRadiusBottom: 0.28,
      conduitRadiusTop: 0.18,
    };
  }

  if (type === 'cinder') {
    const maxRadius = 3.65;
    const peakHeight = 3.05;
    const craterRadius = 0.92;
    const craterDepth = 0.78;
    return {
      maxRadius,
      peakHeight,
      craterRadius,
      craterDepth,
      baseY: -2.05,
      cutStartAngle,
      cutGapAngle,
      heightAt: (r, theta) => {
        const rn = r / maxRadius;
        if (rn >= 1) return 0;
        // Straight-sided steep scoria cone (angle of repose ~32°)
        const outerLimit = 0.86;
        let h = 0;
        if (rn < outerLimit) {
          h = peakHeight * Math.pow(1 - rn / outerLimit, 1.08);
          // Flat-ish scoria apron outside main cone
        }
        // Soften shoulder near apron
        const apron = 0.34 * Math.pow(Math.max(0, 1 - rn), 2.1);
        h = Math.max(h, apron);
        // Jagged crater rim variations
        const rimBump = ridgeNoise(theta, 6, 1.4) * 0.12 + ridgeNoise(theta, 13, 0.2) * 0.06;
        h += rimBump * Math.exp(-Math.pow((r - craterRadius) / 0.55, 2));
        // Wide deep bowl-shaped crater
        if (r < craterRadius) {
          const cn = r / craterRadius;
          h -= craterDepth * (1 - Math.pow(cn, 1.85));
        }
        return Math.max(0, h);
      },
      colorAt: (r, y, theta, out) => {
        const hn = y / peakHeight;
        const rust = Math.max(0, ridgeNoise(theta, 5, 2.3)) * 0.16;
        // Oxidized reddish-brown scoria & dark charcoal cinders
        out.setRGB(
          0.27 + hn * 0.16 + rust,
          0.16 + hn * 0.06 + rust * 0.35,
          0.14 + hn * 0.04,
        );
        return out;
      },
      lavaAngles: [2.85, 4.95],
      secondaryConduitAngles: [2.65],
      chamberScale: [1.18, 0.62, 1.12],
      chamberY: -1.25,
      conduitRadiusBottom: 0.22,
      conduitRadiusTop: 0.21,
    };
  }

  // Lava Dome ('dome')
  const maxRadius = 3.85;
  const peakHeight = 2.65;
  const craterRadius = 0.34;
  const craterDepth = 0.08;
  return {
    maxRadius,
    peakHeight,
    craterRadius,
    craterDepth,
    baseY: -2.05,
    cutStartAngle,
    cutGapAngle,
    heightAt: (r, theta) => {
      const rn = r / maxRadius;
      if (rn >= 1) return 0;
      const domeRadius = 2.25;
      let h = 0;
      // Central bulbous steep-sided dome
      if (r < domeRadius) {
        const dn = r / domeRadius;
        h = peakHeight * Math.pow(Math.max(0, 1 - dn * dn * 0.94), 0.56);
        // Thick wrinkled overlapping viscous lobes
        const lobe =
          Math.abs(ridgeNoise(theta, 7, 0.9)) * 0.19 +
          ridgeNoise(theta, 12, 2.4) * 0.09 +
          Math.sin(dn * Math.PI * 3.5) * 0.065;
        h += lobe * (1 - dn * 0.25);
      }
      // Surrounding older rocky crater platform collar
      const collarDist = Math.abs(r - 2.65);
      const collar = 0.68 * Math.exp(-(collarDist * collarDist) / 0.28);
      const apron = 0.48 * Math.pow(Math.max(0, 1 - rn), 1.6);
      h = Math.max(h, collar + apron * 0.45, apron);
      // Tiny summit fracture
      if (r < craterRadius) {
        const cn = r / craterRadius;
        h -= craterDepth * (1 - cn * cn);
      }
      return Math.max(0, h);
    },
    colorAt: (r, y, theta, out) => {
      const isDome = r < 2.28;
      const crack = Math.max(0, 0.45 - Math.abs(ridgeNoise(theta, 7, 0.9))) * 2.2;
      if (isDome) {
        // Pale cooled rhyolite crust with subtle incandescent fissure warmth near top
        const heat = crack * (y / peakHeight) * 0.35;
        out.setRGB(
          0.34 + heat * 0.9,
          0.31 + heat * 0.28,
          0.30,
        );
      } else {
        out.setRGB(0.20, 0.20, 0.23);
      }
      return out;
    },
    lavaAngles: [2.45, 4.15],
    secondaryConduitAngles: [2.3, -0.35],
    chamberScale: [1.35, 0.68, 1.25],
    chamberY: -1.25,
    conduitRadiusBottom: 0.2,
    conduitRadiusTop: 0.22,
  };
}

function buildSurfaceSectorGeometry(
  profile: VolcanoProfileConfig,
  phiStart: number,
  phiLength: number,
  radialSegs: number,
  angularSegs: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const tmpColor = new THREE.Color();

  for (let ir = 0; ir <= radialSegs; ir++) {
    const rn = ir / radialSegs;
    const r = Math.max(0.03, rn * profile.maxRadius);
    for (let ia = 0; ia <= angularSegs; ia++) {
      const an = ia / angularSegs;
      const theta = phiStart + an * phiLength;
      const y = profile.heightAt(r, theta);
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      positions.push(x, y, z);

      profile.colorAt(r, y, theta, tmpColor);
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);

      uvs.push(an * 3, rn * 2.5);
    }
  }

  const row = angularSegs + 1;
  for (let ir = 0; ir < radialSegs; ir++) {
    for (let ia = 0; ia < angularSegs; ia++) {
      const a = ir * row + ia;
      const b = a + 1;
      const c = (ir + 1) * row + ia;
      const d = c + 1;
      // Outward/upward winding
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCutawayWallGeometry(
  profile: VolcanoProfileConfig,
  theta: number,
  radialSegs: number,
  flipNormal: boolean,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ir = 0; ir <= radialSegs; ir++) {
    const rn = ir / radialSegs;
    const r = Math.max(0.02, rn * profile.maxRadius);
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;
    const topY = profile.heightAt(r, theta);
    const botY = profile.baseY;

    // Top vertex
    positions.push(x, topY, z);
    uvs.push(rn, (topY - botY) / (profile.peakHeight - botY));
    // Bottom vertex
    positions.push(x, botY, z);
    uvs.push(rn, 0);
  }

  for (let ir = 0; ir < radialSegs; ir++) {
    const t0 = ir * 2;
    const b0 = t0 + 1;
    const t1 = (ir + 1) * 2;
    const b1 = t1 + 1;
    if (flipNormal) {
      indices.push(t0, t1, b0);
      indices.push(b0, t1, b1);
    } else {
      indices.push(t0, b0, t1);
      indices.push(b0, b1, t1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildBedrockSkirtGeometry(
  profile: VolcanoProfileConfig,
  phiStart: number,
  phiLength: number,
  angularSegs: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ia = 0; ia <= angularSegs; ia++) {
    const an = ia / angularSegs;
    const theta = phiStart + an * phiLength;
    const x = Math.cos(theta) * profile.maxRadius;
    const z = Math.sin(theta) * profile.maxRadius;
    // Top rim meets terrain outer edge (y=0)
    positions.push(x, 0.02, z);
    uvs.push(an * 3, 1);
    // Bottom rim at baseY
    positions.push(x, profile.baseY, z);
    uvs.push(an * 3, 0);
  }

  for (let ia = 0; ia < angularSegs; ia++) {
    const t0 = ia * 2;
    const b0 = t0 + 1;
    const t1 = (ia + 1) * 2;
    const b1 = t1 + 1;
    indices.push(t0, t1, b0);
    indices.push(b0, t1, b1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildLavaFlowRibbon(
  profile: VolcanoProfileConfig,
  angle: number,
  lengthFraction: number,
  width: number,
  material: THREE.Material,
): THREE.Mesh {
  const points: THREE.Vector3[] = [];
  const steps = 18;
  const startR = profile.craterRadius * 0.65;
  const endR = profile.maxRadius * lengthFraction;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = THREE.MathUtils.lerp(startR, endR, t);
    const wiggle = Math.sin(t * Math.PI * 2.5 + angle * 2) * 0.09 * t;
    const th = angle + wiggle;
    const y = profile.heightAt(r, th) + 0.045;
    points.push(new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const tubeGeo = new THREE.TubeGeometry(curve, 24, width, 6, false);
  // Flatten vertically so lava hugs slope like a ribbon instead of a round pipe
  const pos = tubeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.sqrt(x * x + z * z);
    const th = Math.atan2(z, x);
    const surfaceY = profile.heightAt(r, th);
    const curY = pos.getY(i);
    pos.setY(i, surfaceY + (curY - surfaceY) * 0.42 + 0.025);
  }
  tubeGeo.computeVertexNormals();
  const mesh = new THREE.Mesh(tubeGeo, material);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

export interface VolcanoInstance {
  type: VolcanoType;
  group: THREE.Group;
  profile: VolcanoProfileConfig;
  craterCenter: THREE.Vector3;
  markerAnchors: Record<InternalPartId, THREE.Object3D>;
  hitMeshes: THREE.Mesh[];
  setViewMode: (mode: ViewMode) => void;
  updateVisuals: (
    elapsed: number,
    eruptionProgress: number,
    eruptionActive: boolean,
    intensity: number,
    selectedPart: InternalPartId | null,
  ) => void;
  dispose: () => void;
}

export function buildVolcanoModel(type: VolcanoType, textures: TextureBundle): VolcanoInstance {
  const def = VOLCANO_DATA[type];
  const profile = getProfileConfig(type);
  const root = new THREE.Group();
  root.name = `volcano-${type}`;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Pick strata texture per volcano type
  const strataTex =
    type === 'shield'
      ? textures.strataShieldTexture
      : type === 'composite'
        ? textures.strataTexture
        : type === 'cinder'
          ? textures.strataCinderTexture
          : textures.strataDomeTexture;

  // Shared materials
  const exteriorMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: type === 'dome' ? 0.78 : type === 'cinder' ? 0.94 : 0.88,
      metalness: 0.05,
      bumpMap: textures.rockBump,
      bumpScale: type === 'cinder' ? 0.14 : type === 'dome' ? 0.16 : 0.09,
    }),
  );

  const interiorGhostMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.45,
      metalness: 0.08,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const strataMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: strataTex,
      roughness: 0.9,
      metalness: 0.03,
      bumpMap: textures.rockBump,
      bumpScale: 0.06,
      side: THREE.DoubleSide,
    }),
  );

  const bedrockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e222b,
      roughness: 0.92,
      metalness: 0.06,
      bumpMap: textures.rockBump,
      bumpScale: 0.05,
      side: THREE.DoubleSide,
    }),
  );

  const magmaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.magmaTexture,
      color: 0xff9a3c,
      emissive: new THREE.Color(0xff4e00),
      emissiveMap: textures.magmaTexture,
      emissiveIntensity: 1.8,
      roughness: 0.28,
      metalness: 0.04,
    }),
  );

  const lavaFlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.magmaTexture,
      color: 0xff7b22,
      emissive: new THREE.Color(0xff4500),
      emissiveMap: textures.magmaTexture,
      emissiveIntensity: type === 'shield' ? 1.55 : type === 'dome' ? 1.25 : 1.05,
      roughness: 0.35,
      metalness: 0.05,
    }),
  );

  const boulderMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: type === 'cinder' ? 0x3b2622 : type === 'dome' ? 0x4b4644 : 0x262a32,
      roughness: 0.95,
      metalness: 0.04,
    }),
  );

  // ── 1. FULL EXTERIOR GROUP (visible in exterior & ghosted in interior) ──
  const exteriorGroup = new THREE.Group();
  exteriorGroup.name = 'exteriorGroup';
  const fullSurfaceGeo = trackGeo(
    buildSurfaceSectorGeometry(profile, 0, Math.PI * 2, 40, 72),
  );
  const fullSurfaceMesh = new THREE.Mesh(fullSurfaceGeo, exteriorMat);
  fullSurfaceMesh.receiveShadow = true;
  fullSurfaceMesh.castShadow = true;
  exteriorGroup.add(fullSurfaceMesh);

  // Solid base pedestal skirt
  const fullSkirtGeo = trackGeo(buildBedrockSkirtGeometry(profile, 0, Math.PI * 2, 64));
  const fullSkirtMesh = new THREE.Mesh(fullSkirtGeo, bedrockMat);
  fullSkirtMesh.receiveShadow = true;
  exteriorGroup.add(fullSkirtMesh);

  const baseCapGeo = trackGeo(new THREE.CircleGeometry(profile.maxRadius, 64));
  baseCapGeo.rotateX(Math.PI / 2);
  const baseCap = new THREE.Mesh(baseCapGeo, bedrockMat);
  baseCap.position.y = profile.baseY;
  exteriorGroup.add(baseCap);

  root.add(exteriorGroup);

  // ── 2. CUTAWAY GROUP (true open 255° wedge with solid strata cross-section caps) ──
  const cutawayGroup = new THREE.Group();
  cutawayGroup.name = 'cutawayGroup';
  const cutArc = Math.PI * 2 - profile.cutGapAngle;

  const cutSurfaceGeo = trackGeo(
    buildSurfaceSectorGeometry(profile, profile.cutStartAngle, cutArc, 38, 60),
  );
  const cutSurfaceMesh = new THREE.Mesh(cutSurfaceGeo, exteriorMat);
  cutSurfaceMesh.receiveShadow = true;
  cutSurfaceMesh.castShadow = true;
  cutawayGroup.add(cutSurfaceMesh);

  const cutSkirtGeo = trackGeo(
    buildBedrockSkirtGeometry(profile, profile.cutStartAngle, cutArc, 52),
  );
  const cutSkirtMesh = new THREE.Mesh(cutSkirtGeo, strataMat);
  cutSkirtMesh.receiveShadow = true;
  cutawayGroup.add(cutSkirtMesh);

  // Bottom wedge floor cap (matches exact surface sector after rotateX(+PI/2))
  const cutFloorGeo = trackGeo(
    new THREE.CircleGeometry(profile.maxRadius, 52, profile.cutStartAngle, cutArc),
  );
  cutFloorGeo.rotateX(Math.PI / 2);
  const cutFloor = new THREE.Mesh(cutFloorGeo, bedrockMat);
  cutFloor.position.y = profile.baseY;
  cutawayGroup.add(cutFloor);

  // Two solid geological cross-section wall faces revealing alternating volcanic layers!
  const wall1Geo = trackGeo(buildCutawayWallGeometry(profile, profile.cutStartAngle, 32, false));
  const wall1 = new THREE.Mesh(wall1Geo, strataMat);
  wall1.receiveShadow = true;
  cutawayGroup.add(wall1);

  const wall2Geo = trackGeo(
    buildCutawayWallGeometry(profile, profile.cutStartAngle + cutArc, 32, true),
  );
  const wall2 = new THREE.Mesh(wall2Geo, strataMat);
  wall2.receiveShadow = true;
  cutawayGroup.add(wall2);

  root.add(cutawayGroup);

  // ── 3. LAVA FLOW RIBBONS & CRATER POOL (distinct per volcano type) ──
  const lavaGroup = new THREE.Group();
  lavaGroup.name = 'lavaFlows';

  const craterPoolY = profile.heightAt(0.05, 0) + 0.08;
  const craterPoolGeo = trackGeo(
    new THREE.CircleGeometry(Math.max(0.24, profile.craterRadius * 0.72), 28),
  );
  craterPoolGeo.rotateX(-Math.PI / 2);
  const craterPool = new THREE.Mesh(craterPoolGeo, magmaMat);
  craterPool.position.y = craterPoolY;
  lavaGroup.add(craterPool);

  const flowLength =
    type === 'shield' ? 0.92 : type === 'composite' ? 0.56 : type === 'cinder' ? 0.38 : 0.42;
  const flowWidth =
    type === 'shield' ? 0.16 : type === 'composite' ? 0.095 : type === 'cinder' ? 0.07 : 0.12;

  const flowMeshes: THREE.Mesh[] = [];
  profile.lavaAngles.forEach((ang, idx) => {
    const m = buildLavaFlowRibbon(
      profile,
      ang,
      flowLength - idx * 0.04,
      flowWidth * (idx % 2 === 0 ? 1 : 0.78),
      lavaFlowMat,
    );
    trackGeo(m.geometry);
    flowMeshes.push(m);
    lavaGroup.add(m);
  });

  // For Lava Dome, add sculptural overlapping viscous rock lobes + incandescent core glow fissures
  const domeLobesGroup = new THREE.Group();
  if (type === 'dome') {
    const lobeGeo = trackGeo(new THREE.DodecahedronGeometry(0.62, 1));
    const lobeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4c4643,
        roughness: 0.85,
        metalness: 0.08,
        bumpMap: textures.rockBump,
        bumpScale: 0.14,
      }),
    );
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.3;
      const dist = 0.65 + (i % 3) * 0.32;
      const m = new THREE.Mesh(lobeGeo, lobeMat);
      m.position.set(
        Math.cos(ang) * dist,
        1.15 + (2 - (i % 3)) * 0.32,
        Math.sin(ang) * dist,
      );
      m.scale.set(1.0 + (i % 2) * 0.25, 0.78, 0.9);
      m.rotation.set(i * 0.4, ang, i * 0.2);
      m.castShadow = true;
      m.receiveShadow = true;
      domeLobesGroup.add(m);
    }
    // Glowing fissure ring beneath the top lobes
    const fissureGeo = trackGeo(new THREE.TorusGeometry(0.88, 0.09, 10, 28));
    fissureGeo.rotateX(Math.PI / 2);
    const fissure = new THREE.Mesh(fissureGeo, magmaMat);
    fissure.position.y = 1.88;
    domeLobesGroup.add(fissure);
    root.add(domeLobesGroup);
  }
  root.add(lavaGroup);

  // ── 4. INSTANCED VOLCANIC BOULDERS / SCORIA DEPOSITS (grounded at exact surface height) ──
  const boulderCount = type === 'cinder' ? 46 : 30;
  const boulderGeo = trackGeo(new THREE.DodecahedronGeometry(0.16, 0));
  const boulders = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCount);
  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();
  for (let i = 0; i < boulderCount; i++) {
    const theta = (i / boulderCount) * Math.PI * 2 * 1.618 + i * 0.45;
    const rn = type === 'cinder' ? 0.56 + (i % 7) * 0.055 : 0.72 + (i % 6) * 0.045;
    const r = Math.min(profile.maxRadius * 0.94, profile.maxRadius * rn);
    const y = profile.heightAt(r, theta);
    dummy.position.set(Math.cos(theta) * r, y + 0.02, Math.sin(theta) * r);
    const s = 0.65 + ((i * 37) % 100) / 110;
    dummy.scale.set(s * 1.2, s * 0.72, s);
    dummy.rotation.set(i * 0.5, i * 1.1, i * 0.3);
    dummy.updateMatrix();
    boulders.setMatrixAt(i, dummy.matrix);
    const shade = 0.8 + ((i * 19) % 40) / 100;
    tintColor.setRGB(shade, shade * 0.95, shade * 0.92);
    boulders.setColorAt(i, tintColor);
  }
  boulders.instanceMatrix.needsUpdate = true;
  if (boulders.instanceColor) boulders.instanceColor.needsUpdate = true;
  boulders.computeBoundingSphere();
  boulders.castShadow = true;
  boulders.receiveShadow = true;
  exteriorGroup.add(boulders);

  // ── 5. INTERNAL GEOLOGICAL STRUCTURE (Magma chamber, main & secondary conduits) ──
  const internalGroup = new THREE.Group();
  internalGroup.name = 'internalStructure';

  // Sculpted organic magma chamber
  const chamberGeo = trackGeo(new THREE.SphereGeometry(1, 28, 20));
  const chamberMesh = new THREE.Mesh(chamberGeo, magmaMat);
  chamberMesh.scale.set(...profile.chamberScale);
  chamberMesh.position.set(0, profile.chamberY, 0);
  chamberMesh.userData.partId = 'magma_chamber' satisfies InternalPartId;
  internalGroup.add(chamberMesh);

  // Soft outer glowing halo around chamber
  const chamberHaloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff621a,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const chamberHalo = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.12, 20, 16)), chamberHaloMat);
  chamberHalo.scale.set(...profile.chamberScale);
  chamberHalo.position.set(0, profile.chamberY, 0);
  internalGroup.add(chamberHalo);

  // Main conduit rising smoothly from magma chamber up into the crater throat
  const conduitCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, profile.chamberY + profile.chamberScale[1] * 0.45, 0),
    new THREE.Vector3(0.06, 0, -0.04),
    new THREE.Vector3(-0.04, profile.peakHeight * 0.52, 0.03),
    new THREE.Vector3(0, craterPoolY - 0.04, 0),
  ]);
  const mainConduitGeo = trackGeo(
    new THREE.TubeGeometry(conduitCurve, 28, (profile.conduitRadiusBottom + profile.conduitRadiusTop) / 2, 16, false),
  );
  const mainConduitMesh = new THREE.Mesh(mainConduitGeo, magmaMat);
  mainConduitMesh.userData.partId = 'main_conduit' satisfies InternalPartId;
  internalGroup.add(mainConduitMesh);

  // Flared crater throat cone
  const throatGeo = trackGeo(
    new THREE.CylinderGeometry(
      profile.craterRadius * 0.68,
      profile.conduitRadiusTop * 1.15,
      Math.max(0.42, profile.craterDepth * 1.25),
      20,
      1,
      false,
    ),
  );
  const throatMesh = new THREE.Mesh(throatGeo, magmaMat);
  throatMesh.position.y = craterPoolY - Math.max(0.42, profile.craterDepth * 1.25) * 0.48;
  throatMesh.userData.partId = 'crater' satisfies InternalPartId;
  internalGroup.add(throatMesh);

  // Secondary conduits / branching dikes reaching flanks
  const secondaryMeshes: THREE.Mesh[] = [];
  profile.secondaryConduitAngles.forEach((ang, idx) => {
    const targetR = profile.maxRadius * (type === 'shield' ? 0.56 : 0.44);
    const startY = type === 'composite' ? 0.45 + idx * 0.55 : -0.35 + idx * 0.35;
    const endY = profile.heightAt(targetR, ang) - 0.08;
    const secCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, startY, 0),
      new THREE.Vector3(Math.cos(ang) * targetR * 0.48, THREE.MathUtils.lerp(startY, endY, 0.55), Math.sin(ang) * targetR * 0.48),
      new THREE.Vector3(Math.cos(ang) * targetR, endY, Math.sin(ang) * targetR),
    ]);
    const secGeo = trackGeo(new THREE.TubeGeometry(secCurve, 18, profile.conduitRadiusTop * 0.48, 10, false));
    const secMesh = new THREE.Mesh(secGeo, magmaMat);
    secMesh.userData.partId = 'secondary_conduits' satisfies InternalPartId;
    secondaryMeshes.push(secMesh);
    internalGroup.add(secMesh);
  });

  // Glowing thin layer veins visible inside the cutaway cross-section walls for clarity
  const veinMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff9238,
      transparent: true,
      opacity: 0.42,
    }),
  );
  const veinCount = type === 'composite' ? 4 : type === 'shield' ? 3 : 2;
  for (let v = 0; v < veinCount; v++) {
    const frac = (v + 1) / (veinCount + 1);
    const yLevel = profile.baseY + (profile.peakHeight - profile.baseY) * (0.28 + frac * 0.42);
    const ringR = profile.maxRadius * (0.55 - frac * 0.25);
    const ringGeo = trackGeo(new THREE.TorusGeometry(ringR, 0.025, 6, 36, cutArc));
    ringGeo.rotateX(Math.PI / 2);
    ringGeo.rotateY(-profile.cutStartAngle);
    const ringMesh = new THREE.Mesh(ringGeo, veinMat);
    ringMesh.position.y = Math.min(yLevel, profile.heightAt(ringR, profile.cutStartAngle + 0.5) - 0.12);
    ringMesh.userData.partId = 'volcanic_layers' satisfies InternalPartId;
    internalGroup.add(ringMesh);
  }

  root.add(internalGroup);

  // ── 6. INTERACTIVE 3D MARKER SPHERES & RAYCAST ANCHORS FOR ALL 7 PARTS ──
  const markersGroup = new THREE.Group();
  markersGroup.name = 'markersGroup';
  const markerAnchors = {} as Record<InternalPartId, THREE.Object3D>;
  const hitMeshes: THREE.Mesh[] = [];
  const markerMeshes: Record<string, THREE.Mesh> = {};

  const dotGeo = trackGeo(new THREE.SphereGeometry(0.14, 16, 16));
  const ringGeo = trackGeo(new THREE.RingGeometry(0.19, 0.26, 24));

  def.internalParts.forEach((part) => {
    const anchor = new THREE.Object3D();
    anchor.position.set(...part.position);
    markersGroup.add(anchor);
    markerAnchors[part.id] = anchor;

    const dotMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(part.color),
        emissive: new THREE.Color(part.color),
        emissiveIntensity: 0.9,
        roughness: 0.2,
      }),
    );
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.userData.partId = part.id;
    dot.layers.set(1); // Dedicated raycast layer
    anchor.add(dot);
    hitMeshes.push(dot);
    markerMeshes[part.id] = dot;

    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfff3e0,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      }),
    );
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.name = 'ring';
    anchor.add(ring);
  });

  // Also add direct mesh hit targets on chamber & conduit
  [chamberMesh, mainConduitMesh, throatMesh, ...secondaryMeshes].forEach((m) => {
    m.layers.enable(1);
    hitMeshes.push(m);
  });

  root.add(markersGroup);

  // Soft contact grounding shadow beneath base pedestal
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(profile.maxRadius * 2.55, profile.maxRadius * 2.55));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = profile.baseY - 0.03;
  root.add(contactShadow);

  const craterCenter = new THREE.Vector3(0, craterPoolY + 0.06, 0);

  let currentMode: ViewMode = 'exterior';

  const setViewMode = (mode: ViewMode) => {
    currentMode = mode;
    if (mode === 'exterior') {
      exteriorGroup.visible = true;
      fullSurfaceMesh.material = exteriorMat;
      fullSkirtMesh.visible = true;
      baseCap.visible = true;
      cutawayGroup.visible = false;
      internalGroup.visible = false;
      markersGroup.visible = false;
      domeLobesGroup.visible = true;
      lavaGroup.visible = true;
      flowMeshes.forEach((f) => (f.visible = true));
    } else if (mode === 'cutaway') {
      exteriorGroup.visible = false;
      cutawayGroup.visible = true;
      internalGroup.visible = true;
      markersGroup.visible = true;
      domeLobesGroup.visible = true;
      lavaGroup.visible = true;
      flowMeshes.forEach((f) => (f.visible = true));
    } else {
      // 'interior' — translucent shell exposing glowing 3D magma plumbing from all 360°
      exteriorGroup.visible = true;
      fullSurfaceMesh.material = interiorGhostMat;
      fullSkirtMesh.visible = false;
      baseCap.visible = false;
      cutawayGroup.visible = false;
      internalGroup.visible = true;
      markersGroup.visible = true;
      domeLobesGroup.visible = true;
      lavaGroup.visible = true;
      flowMeshes.forEach((f) => (f.visible = true));
    }
  };

  setViewMode('exterior');

  const updateVisuals = (
    elapsed: number,
    eruptionProgress: number,
    eruptionActive: boolean,
    intensity: number,
    selectedPart: InternalPartId | null,
  ) => {
    // Animate flowing magma texture offset
    const flowSpeed = eruptionActive ? 0.06 + intensity * 0.28 : 0.035;
    textures.magmaTexture.offset.y = -elapsed * flowSpeed;
    textures.magmaTexture.offset.x = Math.sin(elapsed * 0.22) * 0.05;

    // Pulse magma glow intensity organically
    const pulse = 0.9 + Math.sin(elapsed * 2.6) * 0.14;
    const baseBoost = currentMode === 'exterior' ? 1.15 : 1.75;
    const erupBoost = eruptionActive ? 1.0 + intensity * 1.45 : 1.0;
    magmaMat.emissiveIntensity = baseBoost * pulse * erupBoost;

    if (type === 'shield') {
      lavaFlowMat.emissiveIntensity = eruptionActive
        ? (1.3 + intensity * 1.85) * pulse
        : 1.05 * pulse;
    } else if (type === 'dome') {
      lavaFlowMat.emissiveIntensity = eruptionActive
        ? (1.35 + intensity * 1.7) * pulse
        : 0.95 * pulse;
      // Gently swell the viscous lava dome lobes during eruption!
      const swell = eruptionActive ? 1 + Math.sin(Math.min(1, eruptionProgress) * Math.PI * 0.5) * 0.14 : 1;
      domeLobesGroup.scale.set(swell, 1 + (swell - 1) * 1.35, swell);
    } else {
      lavaFlowMat.emissiveIntensity = eruptionActive
        ? (1.2 + intensity * 1.5) * pulse
        : 0.85 * pulse;
    }

    // Highlight selected internal part marker
    def.internalParts.forEach((p) => {
      const m = markerMeshes[p.id];
      const active = selectedPart === p.id;
      const targetScale = active ? 1.55 : 1.0;
      m.scale.setScalar(targetScale);
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = active ? 2.2 : 0.85;
    });

    // Subtle chamber breathing
    const cSwell = 1 + Math.sin(elapsed * (eruptionActive ? 4.2 : 1.6)) * (eruptionActive ? 0.05 : 0.02);
    chamberMesh.scale.set(
      profile.chamberScale[0] * cSwell,
      profile.chamberScale[1] * cSwell,
      profile.chamberScale[2] * cSwell,
    );
  };

  return {
    type,
    group: root,
    profile,
    craterCenter,
    markerAnchors,
    hitMeshes,
    setViewMode,
    updateVisuals,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

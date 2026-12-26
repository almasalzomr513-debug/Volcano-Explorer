import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { VOLCANO_DATA } from '../data/volcanoes';
import { createEruptionSystem, type EruptionSystem } from '../scene/eruptionSystem';
import { createTextureBundle, type TextureBundle } from '../scene/textures';
import { buildVolcanoModel, type VolcanoInstance } from '../scene/volcanoBuilder';
import {
  createConfiguredRenderer,
  isSoftwareGl,
  scheduleAfterDraw,
  setupStudioEnvironment,
  setupVolcanoLighting,
  type VolcanoLightRig,
} from '../scene/webglUtils';
import type {
  CameraPreset,
  EruptionStatus,
  InternalPartId,
  ViewMode,
  VolcanoType,
} from '../types/volcano';

export interface CameraPose {
  azimuth: number;
  polar: number;
  distanceRatio: number;
}

export interface VolcanoViewportHandle {
  setCameraPreset: (preset: CameraPreset) => void;
  zoomBy: (factor: number) => void;
  toggleAutoRotate: () => boolean;
  setAutoRotate: (value: boolean) => void;
  applySyncedPose: (pose: CameraPose) => void;
}

interface VolcanoViewportProps {
  volcanoType: VolcanoType;
  viewMode: ViewMode;
  eruptionStatus?: EruptionStatus;
  eruptionProgress?: number; // 0..1
  selectedPart?: InternalPartId | null;
  onSelectPart?: (partId: InternalPartId | null) => void;
  showMarkers?: boolean;
  autoRotateInitial?: boolean;
  compact?: boolean;
  onCameraPoseChange?: (pose: CameraPose) => void;
  onEruptionTick?: (dt: number) => void;
  className?: string;
}

interface ProjectedMarker {
  id: InternalPartId;
  name: string;
  color: string;
  x: number;
  y: number;
  visible: boolean;
}

// Reusable module-scope math helpers (zero GC inside animation loop)
const _tmpVec = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _spherical = new THREE.Spherical();
const _offset = new THREE.Vector3();

export const VolcanoViewport = forwardRef<VolcanoViewportHandle, VolcanoViewportProps>(
  function VolcanoViewport(
    {
      volcanoType,
      viewMode,
      eruptionStatus = 'idle',
      eruptionProgress = 0,
      selectedPart = null,
      onSelectPart,
      showMarkers = true,
      autoRotateInitial = false,
      compact = false,
      onCameraPoseChange,
      onEruptionTick,
      className = '',
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);
    const [webglUnavailable, setWebglUnavailable] = useState(false);
    const [projectedMarkers, setProjectedMarkers] = useState<ProjectedMarker[]>([]);

    // Mutable refs so React state updates never recreate WebGLRenderer
    const stateRef = useRef({
      volcanoType,
      viewMode,
      eruptionStatus,
      eruptionProgress,
      selectedPart,
      showMarkers,
      autoRotate: autoRotateInitial && !isSoftwareGl,
      isSyncApplying: false,
      transitionActive: false,
      transitionTargetPos: new THREE.Vector3(),
      transitionTargetLook: new THREE.Vector3(),
      onSelectPart,
      onCameraPoseChange,
      onEruptionTick,
    });

    stateRef.current.viewMode = viewMode;
    stateRef.current.eruptionStatus = eruptionStatus;
    stateRef.current.eruptionProgress = eruptionProgress;
    stateRef.current.selectedPart = selectedPart;
    stateRef.current.showMarkers = showMarkers;
    stateRef.current.onSelectPart = onSelectPart;
    stateRef.current.onCameraPoseChange = onCameraPoseChange;
    stateRef.current.onEruptionTick = onEruptionTick;

    const sceneApiRef = useRef<{
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      scene: THREE.Scene;
      renderer: THREE.WebGLRenderer;
      textures: TextureBundle;
      lights: VolcanoLightRig;
      volcano: VolcanoInstance | null;
      eruption: EruptionSystem | null;
      loadVolcano: (type: VolcanoType) => void;
      resetCameraToPreset: (preset: CameraPreset, instant?: boolean) => void;
      lastEruptionStatus: EruptionStatus;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      setCameraPreset: (preset: CameraPreset) => {
        sceneApiRef.current?.resetCameraToPreset(preset, isSoftwareGl);
      },
      zoomBy: (factor: number) => {
        const api = sceneApiRef.current;
        if (!api) return;
        const { camera, controls } = api;
        const def = VOLCANO_DATA[stateRef.current.volcanoType];
        _offset.copy(camera.position).sub(controls.target);
        const curLen = _offset.length();
        const nextLen = THREE.MathUtils.clamp(
          curLen * factor,
          def.cameraConfig.minDistance,
          def.cameraConfig.maxDistance,
        );
        _offset.normalize().multiplyScalar(nextLen);
        stateRef.current.transitionTargetPos.copy(controls.target).add(_offset);
        stateRef.current.transitionTargetLook.copy(controls.target);
        stateRef.current.transitionActive = true;
      },
      toggleAutoRotate: () => {
        const next = !stateRef.current.autoRotate;
        stateRef.current.autoRotate = next;
        if (sceneApiRef.current) {
          sceneApiRef.current.controls.autoRotate = next;
        }
        return next;
      },
      setAutoRotate: (value: boolean) => {
        stateRef.current.autoRotate = value;
        if (sceneApiRef.current) {
          sceneApiRef.current.controls.autoRotate = value;
        }
      },
      applySyncedPose: (pose: CameraPose) => {
        const api = sceneApiRef.current;
        if (!api) return;
        const { camera, controls } = api;
        const def = VOLCANO_DATA[stateRef.current.volcanoType];
        const defaultDist = _tmpVec
          .set(...def.cameraConfig.defaultPos)
          .distanceTo(new THREE.Vector3(...def.cameraConfig.target));
        const dist = THREE.MathUtils.clamp(
          defaultDist * pose.distanceRatio,
          def.cameraConfig.minDistance,
          def.cameraConfig.maxDistance,
        );
        _spherical.set(dist, pose.polar, pose.azimuth);
        _offset.setFromSpherical(_spherical);
        stateRef.current.isSyncApplying = true;
        stateRef.current.transitionActive = false;
        camera.position.copy(controls.target).add(_offset);
        controls.update();
        stateRef.current.isSyncApplying = false;
      },
    }));

    // Main WebGL initialization — runs once per mount
    useEffect(() => {
      const mount = mountRef.current;
      const container = containerRef.current;
      if (!mount || !container) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = createConfiguredRenderer();
      } catch {
        setWebglUnavailable(true);
        return;
      }

      const initW = Math.max(100, container.clientWidth);
      const initH = Math.max(100, container.clientHeight);
      renderer.setSize(initW, initH);
      mount.innerHTML = '';
      mount.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const scene = new THREE.Scene();
      const disposeEnv = setupStudioEnvironment(renderer, scene);
      const lights = setupVolcanoLighting(scene);
      const textures = createTextureBundle(renderer);

      const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.2, 120);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.enablePan = true;
      controls.maxPolarAngle = Math.PI * 0.56;
      controls.minPolarAngle = 0.08;
      controls.autoRotate = stateRef.current.autoRotate;
      controls.autoRotateSpeed = 0.85;

      // Cancel camera preset transitions as soon as user interacts
      const handleControlStart = () => {
        stateRef.current.transitionActive = false;
      };
      controls.addEventListener('start', handleControlStart);

      const handleControlChange = () => {
        if (stateRef.current.isSyncApplying) return;
        const cb = stateRef.current.onCameraPoseChange;
        if (!cb) return;
        const def = VOLCANO_DATA[stateRef.current.volcanoType];
        _offset.copy(camera.position).sub(controls.target);
        _spherical.setFromVector3(_offset);
        const defaultDist = _tmpVec
          .set(...def.cameraConfig.defaultPos)
          .distanceTo(_targetLook.set(...def.cameraConfig.target));
        cb({
          azimuth: _spherical.theta,
          polar: _spherical.phi,
          distanceRatio: _spherical.radius / Math.max(0.01, defaultDist),
        });
      };
      controls.addEventListener('change', handleControlChange);

      const api = {
        camera,
        controls,
        scene,
        renderer,
        textures,
        lights,
        volcano: null as VolcanoInstance | null,
        eruption: null as EruptionSystem | null,
        lastEruptionStatus: 'idle' as EruptionStatus,
        loadVolcano: (type: VolcanoType) => {
          if (api.eruption) {
            scene.remove(api.eruption.group);
            api.eruption.dispose();
            api.eruption = null;
          }
          if (api.volcano) {
            scene.remove(api.volcano.group);
            api.volcano.dispose();
            api.volcano = null;
          }

          const def = VOLCANO_DATA[type];
          const volcano = buildVolcanoModel(type, textures);
          volcano.setViewMode(stateRef.current.viewMode);
          scene.add(volcano.group);

          const eruption = createEruptionSystem(
            type,
            volcano.profile,
            volcano.craterCenter,
            textures,
          );
          scene.add(eruption.group);

          api.volcano = volcano;
          api.eruption = eruption;

          controls.minDistance = def.cameraConfig.minDistance;
          controls.maxDistance = def.cameraConfig.maxDistance;
          lights.craterGlow.position.copy(volcano.craterCenter).add(new THREE.Vector3(0, 0.85, 0));
          lights.chamberGlow.position.set(0, volcano.profile.chamberY + 0.1, 0.9);
          api.resetCameraToPreset('default', true);
        },
        resetCameraToPreset: (preset: CameraPreset, instant = false) => {
          const def = VOLCANO_DATA[stateRef.current.volcanoType];
          const cfg = def.cameraConfig;
          const posArr =
            preset === 'top'
              ? cfg.topPos
              : preset === 'side'
                ? cfg.sidePos
                : preset === 'front'
                  ? cfg.frontPos
                  : cfg.defaultPos;
          _targetPos.set(...posArr);
          _targetLook.set(...cfg.target);

          if (instant) {
            stateRef.current.transitionActive = false;
            camera.position.copy(_targetPos);
            controls.target.copy(_targetLook);
            controls.update();
          } else {
            stateRef.current.transitionTargetPos.copy(_targetPos);
            stateRef.current.transitionTargetLook.copy(_targetLook);
            stateRef.current.transitionActive = true;
          }
        },
      };

      sceneApiRef.current = api;
      api.loadVolcano(stateRef.current.volcanoType);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Raycasting on pointer click for 3D internal component picking
      const raycaster = new THREE.Raycaster();
      raycaster.layers.set(1);
      const pointer = new THREE.Vector2();
      let pointerDownX = 0;
      let pointerDownY = 0;

      const onPointerDown = (e: PointerEvent) => {
        pointerDownX = e.clientX;
        pointerDownY = e.clientY;
      };
      const onPointerUp = (e: PointerEvent) => {
        const dx = e.clientX - pointerDownX;
        const dy = e.clientY - pointerDownY;
        if (dx * dx + dy * dy > 36) return; // Ignore orbit drags
        const volcano = api.volcano;
        if (!volcano || stateRef.current.viewMode === 'exterior') return;
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(volcano.hitMeshes, false);
        if (hits.length > 0) {
          const partId = hits[0].object.userData.partId as InternalPartId | undefined;
          if (partId) {
            stateRef.current.onSelectPart?.(partId);
          }
        }
      };
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      // Resize observer
      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(80, Math.floor(entry.contentRect.width));
        const h = Math.max(80, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      resizeObserver.observe(container);

      // Main animation loop (paused nicely on software WebGL via afterDraw)
      let frameId = 0;
      let timerId = 0;
      let disposed = false;
      let prevTime = performance.now();
      let elapsed = 0;
      let markerFrameAccum = 0;

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.08, Math.max(0.001, (now - prevTime) / 1000));
        prevTime = now;

        const st = stateRef.current;
        const isPaused = st.eruptionStatus === 'paused';
        const isRunning = st.eruptionStatus === 'running';
        if (!isPaused) {
          elapsed += dt;
        }

        // Notify parent simulation clock if running
        if (isRunning && st.onEruptionTick) {
          st.onEruptionTick(dt);
        }

        // Smooth camera preset transition
        if (st.transitionActive) {
          const lambda = 7.5;
          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            st.transitionTargetPos.x,
            lambda,
            dt,
          );
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            st.transitionTargetPos.y,
            lambda,
            dt,
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            st.transitionTargetPos.z,
            lambda,
            dt,
          );
          controls.target.x = THREE.MathUtils.damp(
            controls.target.x,
            st.transitionTargetLook.x,
            lambda,
            dt,
          );
          controls.target.y = THREE.MathUtils.damp(
            controls.target.y,
            st.transitionTargetLook.y,
            lambda,
            dt,
          );
          controls.target.z = THREE.MathUtils.damp(
            controls.target.z,
            st.transitionTargetLook.z,
            lambda,
            dt,
          );
          if (
            camera.position.distanceTo(st.transitionTargetPos) < 0.04 &&
            controls.target.distanceTo(st.transitionTargetLook) < 0.04
          ) {
            st.transitionActive = false;
          }
        }

        controls.autoRotate = st.autoRotate && !isSoftwareGl;
        controls.update();

        // Update volcano visuals & eruption particles
        const volcano = api.volcano;
        const eruption = api.eruption;
        const def = VOLCANO_DATA[st.volcanoType];

        if (api.lastEruptionStatus !== st.eruptionStatus) {
          if (st.eruptionStatus === 'idle' && eruption) {
            eruption.reset();
          }
          api.lastEruptionStatus = st.eruptionStatus;
        }

        const intensityRatio = isRunning
          ? Math.min(
              1,
              (def.eruption.peakIntensity / 100) *
                (0.45 + Math.sin(Math.min(1, st.eruptionProgress) * Math.PI) * 0.72),
            )
          : st.eruptionStatus === 'paused'
            ? (def.eruption.peakIntensity / 100) * 0.85
            : 0;

        if (volcano) {
          volcano.updateVisuals(
            elapsed,
            st.eruptionProgress,
            isRunning || st.eruptionStatus === 'paused',
            intensityRatio,
            st.selectedPart,
          );

          // Billboard marker rings toward camera
          def.internalParts.forEach((p) => {
            const anchor = volcano.markerAnchors[p.id];
            const ring = anchor?.getObjectByName('ring');
            if (ring) {
              ring.lookAt(camera.position);
            }
          });
        }

        if (eruption && !isPaused) {
          eruption.update(dt, elapsed, isRunning, st.eruptionProgress, intensityRatio);
        }

        // Dynamic crater glow light pulse
        lights.craterGlow.intensity = isRunning
          ? 5.5 + intensityRatio * 14.0 + Math.sin(elapsed * 9) * 1.8
          : 4.2 + Math.sin(elapsed * 2.1) * 0.5;
        lights.chamberGlow.intensity =
          st.viewMode === 'exterior'
            ? 0
            : isRunning
              ? 6.2 + intensityRatio * 5.0
              : 4.2;

        renderer.render(scene, camera);

        // Project Arabic DOM marker pins smoothly every ~50ms when internal/cutaway view is active
        markerFrameAccum += dt;
        if (
          volcano &&
          st.showMarkers &&
          (st.viewMode === 'cutaway' || st.viewMode === 'interior') &&
          markerFrameAccum >= 0.05
        ) {
          markerFrameAccum = 0;
          const cw = container.clientWidth;
          const ch = container.clientHeight;
          const next: ProjectedMarker[] = def.internalParts.map((part) => {
            const anchor = volcano.markerAnchors[part.id];
            anchor.getWorldPosition(_tmpVec);
            _tmpVec.project(camera);
            const onScreen =
              _tmpVec.z >= -1 &&
              _tmpVec.z <= 1 &&
              _tmpVec.x >= -0.95 &&
              _tmpVec.x <= 0.95 &&
              _tmpVec.y >= -0.95 &&
              _tmpVec.y <= 0.95;
            return {
              id: part.id,
              name: part.name,
              color: part.color,
              x: ((_tmpVec.x + 1) / 2) * cw,
              y: ((-_tmpVec.y + 1) / 2) * ch,
              visible: onScreen,
            };
          });
          setProjectedMarkers(next);
        } else if (
          (!st.showMarkers || st.viewMode === 'exterior') &&
          markerFrameAccum >= 0.1
        ) {
          markerFrameAccum = 0;
          setProjectedMarkers((prev) => (prev.length ? [] : prev));
        }

        if (isSoftwareGl) {
          scheduleAfterDraw(renderer, tick, (id) => {
            timerId = id;
          });
        } else {
          frameId = window.requestAnimationFrame(tick);
        }
      };

      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, tick, (id) => {
          timerId = id;
        });
      } else {
        frameId = window.requestAnimationFrame(tick);
      }

      return () => {
        disposed = true;
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(timerId);
        resizeObserver.disconnect();
        controls.removeEventListener('start', handleControlStart);
        controls.removeEventListener('change', handleControlChange);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        controls.dispose();
        api.eruption?.dispose();
        api.volcano?.dispose();
        textures.dispose();
        disposeEnv();
        renderer.dispose();
        sceneApiRef.current = null;
      };
    }, []);

    // Switch volcano geometry cleanly when volcanoType prop changes
    useEffect(() => {
      if (stateRef.current.volcanoType === volcanoType) return;
      stateRef.current.volcanoType = volcanoType;
      sceneApiRef.current?.loadVolcano(volcanoType);
      setProjectedMarkers([]);
    }, [volcanoType]);

    // Update view mode without recreating canvas
    useEffect(() => {
      sceneApiRef.current?.volcano?.setViewMode(viewMode);
      if (viewMode === 'exterior') {
        setProjectedMarkers([]);
      }
    }, [viewMode]);

    if (webglUnavailable || contextLost) {
      const def = VOLCANO_DATA[volcanoType];
      return (
        <div
          className={`relative flex flex-col items-center justify-center rounded-2xl bg-[#10141e] border border-white/10 p-8 text-center ${className}`}
        >
          <h3 className="text-xl font-bold text-[#f3efe9]">{def.name}</h3>
          <p className="mt-2 max-w-md text-sm text-[#a4abb8]">
            تعذر تشغيل العرض ثلاثي الأبعاد حالياً في المتصفح. يرجى تحديث الصفحة أو تفعيل تسريع الرسومات WebGL.
          </p>
        </div>
      );
    }

    return (
      <div
        ref={containerRef}
        className={`relative w-full h-full overflow-hidden select-none touch-none ${className}`}
        role="region"
        aria-label={`عارض ثلاثي الأبعاد لـ ${VOLCANO_DATA[volcanoType].name}`}
      >
        {/* Dedicated empty WebGL mount ref isolated from React HUD siblings */}
        <div ref={mountRef} className="w-full h-full" />

        {/* Projected Interactive Arabic Marker Pins for Cutaway / Interior Views */}
        {showMarkers &&
          (viewMode === 'cutaway' || viewMode === 'interior') &&
          projectedMarkers.length > 0 && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
              {projectedMarkers.map((m) => {
                if (!m.visible) return null;
                const isSelected = selectedPart === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectPart?.(isSelected ? null : m.id);
                    }}
                    style={{
                      transform: `translate3d(${m.x}px, ${m.y}px, 0) translate(-50%, -50%)`,
                    }}
                    className={`pointer-events-auto absolute top-0 left-0 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] cursor-pointer ${
                      isSelected
                        ? 'bg-[#f97316] border-[#fff3e0] text-white shadow-lg'
                        : 'bg-[#0c1018]/92 border-white/25 text-[#f3efe9] hover:border-[#f97316] hover:text-[#fff7ed]'
                    } ${compact ? 'px-2 py-0.5 text-[10px]' : ''}`}
                    title={m.name}
                  >
                    <span
                      className="inline-block h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: isSelected ? '#ffffff' : m.color }}
                      aria-hidden="true"
                    />
                    <span>{m.name}</span>
                  </button>
                );
              })}
            </div>
          )}
      </div>
    );
  },
);

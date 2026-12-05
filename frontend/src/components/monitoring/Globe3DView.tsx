import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SpaceObjectSummary, ConjunctionEvent } from '../../types/orbital';
import { formatCoordinates } from '../../utils/formatters';
import { latLonRadiusToCartesian } from '../../utils/solarPosition';
import { subscribeFrame } from '../../utils/frameLoop';
import { loadCachedTexture } from '../../utils/textureCache';
import {
  SUN_DIR_VIEW,
  EARTH_SURFACE_VERTEX_SHADER,
  EARTH_SURFACE_FRAGMENT_SHADER,
  NIGHT_BLOOM_VERTEX_SHADER,
  NIGHT_BLOOM_FRAGMENT_SHADER,
  CLOUD_LAYER_VERTEX_SHADER,
  CLOUD_LAYER_FRAGMENT_SHADER,
  ATMOSPHERE_VERTEX_SHADER,
  ATMOSPHERE_FRAGMENT_SHADER,
  ORBIT_LINE_VERTEX_SHADER,
  ORBIT_LINE_FRAGMENT_SHADER,
  createMarkerDotTexture,
  createSelectedGoldGlowTexture,
} from './earthShaders';

export interface Globe3DViewHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
}

export interface GlobeZoomLimits {
  atMin: boolean;
  atMax: boolean;
}

interface Globe3DViewProps {
  objects: SpaceObjectSummary[];
  conjunctions: ConjunctionEvent[];
  selectedObject: SpaceObjectSummary | null;
  onSelectObject: (obj: SpaceObjectSummary) => void;
  showOrbits?: boolean;
  showDebris?: boolean;
  autoRotate?: boolean;
  interactive?: boolean;
  onZoomLimitsChange?: (limits: GlobeZoomLimits) => void;
  className?: string;
}

interface SharedSpriteTextures {
  satDot: THREE.CanvasTexture;
  selectedGlow: THREE.CanvasTexture;
  debrisDot: THREE.CanvasTexture;
  hazardDot: THREE.CanvasTexture;
}

interface ZoomBounds {
  minDistance: number;
  maxDistance: number;
  defaultDistance: number;
}

interface AnimatedOrbitSat {
  sprite: THREE.Sprite;
  points: THREE.Vector3[];
  phase: number;
  speed: number;
}

function computeScrollProgress(): number {
  if (typeof window === 'undefined') return 0;
  const vh = Math.max(1, window.innerHeight);
  const clamped = Math.max(0, Math.min(1, window.scrollY / vh));
  const t = Math.max(0, Math.min(1, clamped / 0.9));
  return t * t * (3 - 2 * t);
}

const EARTH_RADIUS = 1.0;
const NIGHT_BLOOM_RADIUS = EARTH_RADIUS * 1.002;
const CLOUDS_RADIUS = EARTH_RADIUS * 1.012;
const ATMOSPHERE_RADIUS = EARTH_RADIUS * 1.025;
const MIN_OVERLAY_RADIUS = CLOUDS_RADIUS + 0.025;
const EARTH_SEGMENTS = 128;
const OVERLAY_SPHERE_SEGMENTS = 128;
const CAMERA_FOV_DEG = 38;

const EARTH_ROT_RAD_PER_SEC = (Math.PI * 2) / 600;
const CLOUD_ROT_RAD_PER_SEC = EARTH_ROT_RAD_PER_SEC * 1.1;
const INITIAL_EARTH_ROT_Y = -((58 + 90) * Math.PI) / 180;

const REMOTE_DAY_FALLBACK = 'https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg';
const REMOTE_WATER_FALLBACK = 'https://unpkg.com/three-globe/example/img/earth-water.png';

const SUPPLEMENTAL_ORBITS: readonly {
  lat: number;
  lon: number;
  inc: number;
  radius: number;
  opacity: number;
}[] = [
  { lat: 18, lon: 42, inc: 53.2, radius: 1.09, opacity: 0.22 },
  { lat: -24, lon: 112, inc: 97.6, radius: 1.13, opacity: 0.2 },
  { lat: 36, lon: -65, inc: 41.5, radius: 1.16, opacity: 0.18 },
  { lat: -12, lon: 18, inc: 74.0, radius: 1.19, opacity: 0.24 },
  { lat: 52, lon: 155, inc: 64.8, radius: 1.22, opacity: 0.17 },
  { lat: -40, lon: -130, inc: 82.3, radius: 1.25, opacity: 0.21 },
  { lat: 8, lon: 84, inc: 28.5, radius: 1.28, opacity: 0.16 },
  { lat: 62, lon: -18, inc: 98.1, radius: 1.31, opacity: 0.2 },
  { lat: -28, lon: 62, inc: 51.6, radius: 1.33, opacity: 0.18 },
  { lat: 24, lon: -102, inc: 86.4, radius: 1.35, opacity: 0.15 },
];

function computeZoomBounds(width: number, height: number): ZoomBounds {
  const fovRad = (CAMERA_FOV_DEG * Math.PI) / 180;
  const halfFov = fovRad / 2;
  const aspect = Math.max(0.25, width / Math.max(height, 1));
  const tanV = Math.tan(halfFov);
  const effTan = Math.min(tanV, tanV * aspect * 1.05);

  const distForFraction = (fraction: number) =>
    EARTH_RADIUS * Math.sqrt(1 + 1 / Math.pow(fraction * effTan, 2));

  const isMobile = width < 768;
  const minDistance = distForFraction(isMobile ? 0.56 : 0.92);
  const maxDistance = distForFraction(0.36);
  const defaultDistance = distForFraction(isMobile ? 0.44 : 0.74);

  return { minDistance, maxDistance, defaultDistance };
}

function buildOrbitPoints(
  latDeg: number,
  lonDeg: number,
  inclinationDeg: number,
  orbitRadius: number,
  segments = 96
): THREE.Vector3[] {
  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;
  const latRad = latDeg * DEG;
  const effIncRad = Math.max(
    Math.abs(latRad) + 0.002,
    Math.min(Math.PI - 0.002, inclinationDeg * DEG)
  );
  const sinInc = Math.sin(effIncRad);
  const cosInc = Math.cos(effIncRad);

  const sinU = Math.max(-1, Math.min(1, Math.sin(latRad) / Math.max(sinInc, 1e-4)));
  const u0 = Math.asin(sinU);
  const dLon0 = Math.atan2(cosInc * Math.sin(u0), Math.cos(u0)) * RAD;
  const raanDeg = lonDeg - dLon0;

  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const u = (i / segments) * Math.PI * 2;
    const ptLatDeg = Math.asin(Math.max(-1, Math.min(1, sinInc * Math.sin(u)))) * RAD;
    const ptLonDeg = raanDeg + Math.atan2(cosInc * Math.sin(u), Math.cos(u)) * RAD;
    const c = latLonRadiusToCartesian(ptLatDeg, ptLonDeg, orbitRadius);
    pts.push(new THREE.Vector3(c.x, c.y, c.z));
  }
  return pts;
}

function disposeGroupChildren(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      } else if (obj instanceof THREE.Sprite) {
        obj.material?.dispose();
      }
    });
  }
}

let activeRendererCount = 0;

const Globe3DViewBase = forwardRef<Globe3DViewHandle, Globe3DViewProps>(
  (
    {
      objects,
      conjunctions,
      selectedObject,
      onSelectObject,
      showOrbits = true,
      showDebris = true,
      autoRotate = true,
      interactive = true,
      onZoomLimitsChange,
      className = '',
    },
    ref
  ) => {
    const mountRef = useRef<HTMLDivElement>(null);
    const hitLayerRef = useRef<HTMLDivElement>(null);
    const [hoveredObject, setHoveredObject] = useState<SpaceObjectSummary | null>(null);
    const [webglUnavailable, setWebglUnavailable] = useState<boolean>(false);
    const [earthLoaded, setEarthLoaded] = useState<boolean>(false);

    const objectsGroupRef = useRef<THREE.Group | null>(null);
    const orbitsGroupRef = useRef<THREE.Group | null>(null);
    const hazardsGroupRef = useRef<THREE.Group | null>(null);
    const ambientOrbitSatsRef = useRef<AnimatedOrbitSat[]>([]);
    const spriteTexturesRef = useRef<SharedSpriteTextures | null>(null);
    const orbitDimUniformRef = useRef<{ value: number }>({ value: 1.0 });

    const targetDistanceRef = useRef<number>(3.3);
    const zoomBoundsRef = useRef<ZoomBounds>({
      minDistance: 2.8,
      maxDistance: 6.2,
      defaultDistance: 3.3,
    });
    const lastLimitsRef = useRef<GlobeZoomLimits>({ atMin: false, atMax: false });

    const autoRotateRef = useRef<boolean>(autoRotate);
    const prefersReducedMotionRef = useRef<boolean>(false);
    const onSelectObjectRef = useRef(onSelectObject);
    const onZoomLimitsChangeRef = useRef(onZoomLimitsChange);

    useEffect(() => {
      onSelectObjectRef.current = onSelectObject;
    }, [onSelectObject]);

    useEffect(() => {
      onZoomLimitsChangeRef.current = onZoomLimitsChange;
    }, [onZoomLimitsChange]);

    useEffect(() => {
      autoRotateRef.current = autoRotate;
    }, [autoRotate]);

    const emitZoomLimits = (dist: number, bounds: ZoomBounds) => {
      const atMin = dist <= bounds.minDistance + 0.02;
      const atMax = dist >= bounds.maxDistance - 0.02;
      if (lastLimitsRef.current.atMin !== atMin || lastLimitsRef.current.atMax !== atMax) {
        lastLimitsRef.current = { atMin, atMax };
        onZoomLimitsChangeRef.current?.({ atMin, atMax });
      }
    };

    const setTargetZoomDistance = (nextDist: number) => {
      const bounds = zoomBoundsRef.current;
      const clamped = Math.max(bounds.minDistance, Math.min(bounds.maxDistance, nextDist));
      targetDistanceRef.current = clamped;
      emitZoomLimits(clamped, bounds);
    };

    useImperativeHandle(ref, () => ({
      zoomIn: () => setTargetZoomDistance(targetDistanceRef.current * 0.85),
      zoomOut: () => setTargetZoomDistance(targetDistanceRef.current * 1.18),
      resetZoom: () => setTargetZoomDistance(zoomBoundsRef.current.defaultDistance),
    }));

    // Single persistent WebGL scene & renderer initialized ONCE ([] dependencies)
    useEffect(() => {
      const container = mountRef.current;
      const interactionEl = hitLayerRef.current;
      if (!container || !interactionEl) return;

      let disposed = false;

      const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      prefersReducedMotionRef.current = motionQuery.matches;
      const handleMotionChange = (ev: MediaQueryListEvent) => {
        prefersReducedMotionRef.current = ev.matches;
      };
      motionQuery.addEventListener?.('change', handleMotionChange);

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        });
      } catch {
        setWebglUnavailable(true);
        motionQuery.removeEventListener?.('change', handleMotionChange);
        return;
      }

      activeRendererCount += 1;
      console.info(`[Globe3DView] WebGLRenderer ready (active contexts: ${activeRendererCount})`);

      const initW = Math.max(1, window.innerWidth);
      const initH = Math.max(1, window.innerHeight);

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(initW, initH, false);
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.85;

      const canvas = renderer.domElement;
      canvas.style.position = 'absolute';
      canvas.style.inset = '0';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      canvas.style.pointerEvents = 'none';
      canvas.style.background = 'transparent';

      container.innerHTML = '';
      container.appendChild(canvas);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setWebglUnavailable(true);
      };
      canvas.addEventListener('webglcontextlost', handleContextLost, false);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, initW / initH, 0.05, 100);

      // Expose read-only memory stats for diagnostics/verification
      (window as unknown as Record<string, unknown>).__ASTRAVIGIL_WEBGL_STATS__ = () => ({
        rendererCount: activeRendererCount,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
      });

      const sunDirWorld = SUN_DIR_VIEW.clone();

      const sunLight = new THREE.DirectionalLight(0xffd9a0, 1.2);
      sunLight.position.copy(sunDirWorld).multiplyScalar(10);
      scene.add(sunLight);

      const ambientLight = new THREE.AmbientLight(0x2a2530, 0.05);
      scene.add(ambientLight);

      const earthGroup = new THREE.Group();
      earthGroup.rotation.y = INITIAL_EARTH_ROT_Y;
      scene.add(earthGroup);

      const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, EARTH_SEGMENTS, EARTH_SEGMENTS);
      const earthMat = new THREE.ShaderMaterial({
        uniforms: {
          uDayMap: { value: null },
          uNightMap: { value: null },
          uWaterMap: { value: null },
          uNormalMap: { value: null },
          uCloudMap: { value: null },
          uSunDir: { value: sunDirWorld },
          uHasDayMap: { value: 0 },
          uHasNightMap: { value: 0 },
          uHasWaterMap: { value: 0 },
          uHasNormalMap: { value: 0 },
          uHasCloudMap: { value: 0 },
          uCloudOffsetU: { value: 0 },
          uBumpScale: { value: 0.03 },
          uCityLightScale: { value: 1.0 },
        },
        vertexShader: EARTH_SURFACE_VERTEX_SHADER,
        fragmentShader: EARTH_SURFACE_FRAGMENT_SHADER,
      });
      const earthMesh = new THREE.Mesh(earthGeo, earthMat);
      earthMesh.renderOrder = 0;
      earthGroup.add(earthMesh);

      const nightBloomGeo = new THREE.SphereGeometry(
        NIGHT_BLOOM_RADIUS,
        OVERLAY_SPHERE_SEGMENTS,
        OVERLAY_SPHERE_SEGMENTS
      );
      const nightBloomMat = new THREE.ShaderMaterial({
        uniforms: {
          uNightMap: { value: null },
          uCloudMap: { value: null },
          uHasCloudMap: { value: 0 },
          uCloudOffsetU: { value: 0 },
          uSunDir: { value: sunDirWorld },
          uCityLightScale: { value: 1.0 },
        },
        vertexShader: NIGHT_BLOOM_VERTEX_SHADER,
        fragmentShader: NIGHT_BLOOM_FRAGMENT_SHADER,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const nightBloomMesh = new THREE.Mesh(nightBloomGeo, nightBloomMat);
      nightBloomMesh.visible = false;
      nightBloomMesh.renderOrder = 1;
      earthGroup.add(nightBloomMesh);

      const cloudsGeo = new THREE.SphereGeometry(
        CLOUDS_RADIUS,
        OVERLAY_SPHERE_SEGMENTS,
        OVERLAY_SPHERE_SEGMENTS
      );
      const cloudsMat = new THREE.ShaderMaterial({
        uniforms: {
          uCloudMap: { value: null },
          uHasCloudMap: { value: 0 },
          uSunDir: { value: sunDirWorld },
        },
        vertexShader: CLOUD_LAYER_VERTEX_SHADER,
        fragmentShader: CLOUD_LAYER_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
      });
      const cloudsMesh = new THREE.Mesh(cloudsGeo, cloudsMat);
      cloudsMesh.rotation.y = INITIAL_EARTH_ROT_Y;
      cloudsMesh.visible = true;
      cloudsMesh.renderOrder = 2;
      scene.add(cloudsMesh);

      const atmoGeo = new THREE.SphereGeometry(
        ATMOSPHERE_RADIUS,
        OVERLAY_SPHERE_SEGMENTS,
        OVERLAY_SPHERE_SEGMENTS
      );
      const atmoMat = new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: sunDirWorld },
        },
        vertexShader: ATMOSPHERE_VERTEX_SHADER,
        fragmentShader: ATMOSPHERE_FRAGMENT_SHADER,
        side: THREE.BackSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
      atmoMesh.renderOrder = 3;
      scene.add(atmoMesh);

      const spriteTextures: SharedSpriteTextures = {
        satDot: createMarkerDotTexture('#E6B866'),
        selectedGlow: createSelectedGoldGlowTexture(),
        debrisDot: createMarkerDotTexture('#D9694F'),
        hazardDot: createMarkerDotTexture('#D9694F'),
      };
      spriteTexturesRef.current = spriteTextures;

      const orbitsGroup = new THREE.Group();
      const objectsGroup = new THREE.Group();
      const hazardsGroup = new THREE.Group();
      earthGroup.add(orbitsGroup);
      earthGroup.add(objectsGroup);
      earthGroup.add(hazardsGroup);
      orbitsGroupRef.current = orbitsGroup;
      objectsGroupRef.current = objectsGroup;
      hazardsGroupRef.current = hazardsGroup;

      const controls = new OrbitControls(camera, interactionEl);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.enablePan = false;
      controls.enableZoom = false;
      controls.rotateSpeed = 0.5;
      controls.target.set(0, 0, 0);

      let cameraInitialized = false;

      const applyWindowResize = () => {
        if (disposed) return;
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);

        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;

        const isMob = w < 768;
        if (isMob) {
          camera.setViewOffset(w, h, 0, -h * 0.11, w, h);
        } else {
          camera.setViewOffset(w, h, -w * 0.24, -h * 0.04, w, h);
        }
        camera.updateProjectionMatrix();

        const prevBounds = zoomBoundsRef.current;
        const nextBounds = computeZoomBounds(w, h);
        zoomBoundsRef.current = nextBounds;
        controls.minDistance = nextBounds.minDistance;
        controls.maxDistance = nextBounds.maxDistance;

        if (!cameraInitialized) {
          cameraInitialized = true;
          targetDistanceRef.current = nextBounds.defaultDistance;
          camera.position.set(
            0,
            -0.16 * nextBounds.defaultDistance,
            0.987 * nextBounds.defaultDistance
          );
          camera.lookAt(0, 0, 0);
          controls.update();
        } else {
          const span = Math.max(0.001, prevBounds.maxDistance - prevBounds.minDistance);
          const ratio = Math.max(
            0,
            Math.min(1, (targetDistanceRef.current - prevBounds.minDistance) / span)
          );
          const nextDist =
            nextBounds.minDistance + ratio * (nextBounds.maxDistance - nextBounds.minDistance);
          targetDistanceRef.current = nextDist;
          camera.position.setLength(nextDist);
        }

        emitZoomLimits(targetDistanceRef.current, nextBounds);

        // Immediately re-render after resize so the buffer never blanks
        sunDirWorld.copy(SUN_DIR_VIEW).applyQuaternion(camera.quaternion).normalize();
        sunLight.position.copy(sunDirWorld).multiplyScalar(10);
        renderer.render(scene, camera);
      };

      applyWindowResize();

      // Debounced 150ms window resize only (zero ResizeObserver on content containers)
      let resizeTimer = 0;
      const onWindowResize = () => {
        if (resizeTimer) window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(applyWindowResize, 150);
      };
      window.addEventListener('resize', onWindowResize, { passive: true });

      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      const isMobile =
        window.innerWidth < 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
      const use4K = !isMobile && renderer.capabilities.maxTextureSize >= 4096;

      const dayCandidates = use4K
        ? ['/textures/earth-day.jpg', '/textures/earth_day_2048.jpg', REMOTE_DAY_FALLBACK]
        : ['/textures/earth_day_2048.jpg', '/textures/earth-day.jpg', REMOTE_DAY_FALLBACK];

      const fallbackRevealTimer = window.setTimeout(() => {
        if (!disposed) setEarthLoaded(true);
      }, 450);

      // Module-cached textures: loaded once per session and never disposed during toggles/nav
      loadCachedTexture(dayCandidates, maxAnisotropy, true)
        .then((texture) => {
          if (disposed) return;
          earthMat.uniforms.uDayMap.value = texture;
          earthMat.uniforms.uHasDayMap.value = 1;
          setEarthLoaded(true);
        })
        .catch((err) => {
          console.warn('[Globe3DView] Earth day texture unavailable:', err);
          if (!disposed) setEarthLoaded(true);
        });

      loadCachedTexture(['/textures/earth_night_2048.jpg'], maxAnisotropy, true)
        .then((texture) => {
          if (disposed) return;
          earthMat.uniforms.uNightMap.value = texture;
          earthMat.uniforms.uHasNightMap.value = 1;
          nightBloomMat.uniforms.uNightMap.value = texture;
          nightBloomMesh.visible = true;
        })
        .catch((err) => {
          nightBloomMesh.visible = false;
          console.warn('[Globe3DView] Earth night-lights texture unavailable:', err);
        });

      loadCachedTexture(
        ['/textures/earth_specular_2048.jpg', '/textures/earth-water.jpg', REMOTE_WATER_FALLBACK],
        maxAnisotropy,
        false
      )
        .then((texture) => {
          if (disposed) return;
          earthMat.uniforms.uWaterMap.value = texture;
          earthMat.uniforms.uHasWaterMap.value = 1;
        })
        .catch((err) => {
          console.warn('[Globe3DView] Earth water mask texture unavailable:', err);
        });

      loadCachedTexture(['/textures/earth_normal_2048.jpg'], maxAnisotropy, false)
        .then((texture) => {
          if (disposed) return;
          earthMat.uniforms.uNormalMap.value = texture;
          earthMat.uniforms.uHasNormalMap.value = 1;
        })
        .catch((err) => {
          console.warn('[Globe3DView] Earth normal/topography texture unavailable:', err);
        });

      loadCachedTexture(['/textures/earth_clouds_4096.png'], maxAnisotropy, false)
        .then((texture) => {
          if (disposed) return;
          cloudsMat.uniforms.uCloudMap.value = texture;
          cloudsMat.uniforms.uHasCloudMap.value = 1;
          earthMat.uniforms.uCloudMap.value = texture;
          earthMat.uniforms.uHasCloudMap.value = 1;
          nightBloomMat.uniforms.uCloudMap.value = texture;
          nightBloomMat.uniforms.uHasCloudMap.value = 1;
          cloudsMesh.visible = true;
        })
        .catch((err) => {
          console.warn(
            '[Globe3DView] Cloud texture failed to load; using 5-octave procedural fallback:',
            err
          );
        });

      let globeActiveForWheel = false;
      let pointerDownX = 0;
      let pointerDownY = 0;
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();

      const pickVisibleSatellite = (clientX: number, clientY: number): SpaceObjectSummary | null => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return null;
        pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(pointerNdc, camera);
        const spriteHits = raycaster.intersectObjects(objectsGroup.children, false);
        if (spriteHits.length === 0) return null;

        const earthHits = raycaster.intersectObject(earthMesh, false);
        const earthDist = earthHits.length > 0 ? earthHits[0].distance : Infinity;

        for (let i = 0; i < spriteHits.length; i++) {
          const hit = spriteHits[i];
          const obj = hit.object.userData?.spaceObject as SpaceObjectSummary | undefined;
          if (obj && hit.distance < earthDist) {
            return obj;
          }
        }
        return null;
      };

      const onPointerDown = (e: PointerEvent) => {
        globeActiveForWheel = true;
        pointerDownX = e.clientX;
        pointerDownY = e.clientY;
      };

      const onDocumentPointerDown = (e: PointerEvent) => {
        if (!interactionEl.contains(e.target as Node)) {
          globeActiveForWheel = false;
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        const hit = pickVisibleSatellite(e.clientX, e.clientY);
        setHoveredObject((prev) => (prev?.norad_id === hit?.norad_id ? prev : hit));
        interactionEl.style.cursor = hit ? 'pointer' : '';
      };

      const onPointerLeave = () => {
        setHoveredObject(null);
        interactionEl.style.cursor = '';
      };

      const onPointerUp = (e: PointerEvent) => {
        const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
        if (moved > 6) return;
        const hit = pickVisibleSatellite(e.clientX, e.clientY);
        if (hit) {
          onSelectObjectRef.current(hit);
        }
      };

      const onWheel = (e: WheelEvent) => {
        if (!(e.ctrlKey || e.metaKey || globeActiveForWheel)) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        const factor = Math.exp(e.deltaY * 0.0014);
        setTargetZoomDistance(targetDistanceRef.current * factor);
      };

      interactionEl.addEventListener('pointerdown', onPointerDown);
      interactionEl.addEventListener('pointermove', onPointerMove);
      interactionEl.addEventListener('pointerleave', onPointerLeave);
      interactionEl.addEventListener('pointerup', onPointerUp);
      interactionEl.addEventListener('wheel', onWheel, { passive: false });
      document.addEventListener('pointerdown', onDocumentPointerDown);

      let pSmooth = computeScrollProgress();
      let lastAppliedOpacity = -1;

      // Always running single shared RAF loop (never pauses or hides on non-Overview pages)
      const unsubscribeFrame = subscribeFrame((_now, dtSec) => {
        if (disposed) return;

        // Smooth continuous page-state interpolation: 0 (Overview) -> 1 (other sections)
        const pTarget = computeScrollProgress();
        if (prefersReducedMotionRef.current) {
          pSmooth = pTarget;
        } else {
          const lerpRate = 1 - Math.exp(-dtSec * 5.0);
          pSmooth += (pTarget - pSmooth) * lerpRate;
        }

        const nextOpacity = 1.0 - 0.7 * pSmooth;
        if (Math.abs(nextOpacity - lastAppliedOpacity) > 0.001) {
          lastAppliedOpacity = nextOpacity;
          canvas.style.opacity = nextOpacity.toFixed(4);
        }

        const planetScale = 1.0 + 0.12 * pSmooth;
        const shiftX = 0.24 * pSmooth;
        const shiftY = -0.14 * pSmooth;

        earthGroup.scale.setScalar(planetScale);
        cloudsMesh.scale.setScalar(planetScale);
        atmoMesh.scale.setScalar(planetScale);

        earthGroup.position.set(shiftX, shiftY, 0);
        cloudsMesh.position.set(shiftX, shiftY, 0);
        atmoMesh.position.set(shiftX, shiftY, 0);

        const dimFactor = 1.0 - 0.4 * pSmooth;
        earthMat.uniforms.uCityLightScale.value = dimFactor;
        nightBloomMat.uniforms.uCityLightScale.value = dimFactor;
        orbitDimUniformRef.current.value = dimFactor;

        if (!prefersReducedMotionRef.current && autoRotateRef.current) {
          earthGroup.rotation.y += EARTH_ROT_RAD_PER_SEC * dtSec;
          cloudsMesh.rotation.y += CLOUD_ROT_RAD_PER_SEC * dtSec;
          const relativeCloudOffsetU = (cloudsMesh.rotation.y - earthGroup.rotation.y) / (Math.PI * 2);
          earthMat.uniforms.uCloudOffsetU.value = relativeCloudOffsetU;
          nightBloomMat.uniforms.uCloudOffsetU.value = relativeCloudOffsetU;

          const sats = ambientOrbitSatsRef.current;
          for (let i = 0; i < sats.length; i++) {
            const sat = sats[i];
            if (sat.points.length < 2) continue;
            const rawPhase = sat.phase + sat.speed * dtSec;
            sat.phase = ((rawPhase % 1) + 1) % 1;
            const maxIdx = sat.points.length - 1;
            const idxF = sat.phase * maxIdx;
            const idx0 = Math.max(0, Math.min(maxIdx, Math.floor(idxF)));
            const idx1 = (idx0 + 1) % sat.points.length;
            const frac = idxF - idx0;
            sat.sprite.position.lerpVectors(sat.points[idx0], sat.points[idx1], frac);
            sat.sprite.material.opacity = 0.78 * dimFactor;
          }
        }

        controls.update();
        const currentDist = camera.position.length();
        const targetDist = targetDistanceRef.current;
        if (Math.abs(targetDist - currentDist) > 0.0005) {
          const lerpAlpha = 1 - Math.exp(-dtSec * 9.0);
          const nextDist = currentDist + (targetDist - currentDist) * lerpAlpha;
          camera.position.setLength(nextDist);
        }

        sunDirWorld.copy(SUN_DIR_VIEW).applyQuaternion(camera.quaternion).normalize();
        sunLight.position.copy(sunDirWorld).multiplyScalar(10);

        renderer.render(scene, camera);
      });

      return () => {
        disposed = true;
        activeRendererCount = Math.max(0, activeRendererCount - 1);
        unsubscribeFrame();
        window.clearTimeout(fallbackRevealTimer);
        if (resizeTimer) window.clearTimeout(resizeTimer);
        window.removeEventListener('resize', onWindowResize);
        document.removeEventListener('pointerdown', onDocumentPointerDown);
        motionQuery.removeEventListener?.('change', handleMotionChange);

        interactionEl.removeEventListener('pointerdown', onPointerDown);
        interactionEl.removeEventListener('pointermove', onPointerMove);
        interactionEl.removeEventListener('pointerleave', onPointerLeave);
        interactionEl.removeEventListener('pointerup', onPointerUp);
        interactionEl.removeEventListener('wheel', onWheel);
        canvas.removeEventListener('webglcontextlost', handleContextLost);

        controls.dispose();
        disposeGroupChildren(objectsGroup);
        disposeGroupChildren(orbitsGroup);
        disposeGroupChildren(hazardsGroup);

        earthGeo.dispose();
        earthMat.dispose();
        nightBloomGeo.dispose();
        nightBloomMat.dispose();
        cloudsGeo.dispose();
        cloudsMat.dispose();
        atmoGeo.dispose();
        atmoMat.dispose();

        Object.values(spriteTextures).forEach((t) => t.dispose());
        spriteTexturesRef.current = null;

        if (canvas.parentNode) {
          canvas.parentNode.removeChild(canvas);
        }
        renderer.dispose();
      };
    }, []);

    // Sync orbit curves & satellite dots (lightweight updates without touching WebGLRenderer/sphere meshes)
    useEffect(() => {
      const objectsGroup = objectsGroupRef.current;
      const orbitsGroup = orbitsGroupRef.current;
      const hazardsGroup = hazardsGroupRef.current;
      const textures = spriteTexturesRef.current;
      if (!objectsGroup || !orbitsGroup || !hazardsGroup || !textures) return;

      disposeGroupChildren(objectsGroup);
      disposeGroupChildren(orbitsGroup);
      disposeGroupChildren(hazardsGroup);
      ambientOrbitSatsRef.current = [];

      const orbitDescriptors: { pts: THREE.Vector3[]; isSelected: boolean; opacity: number }[] = [];

      objects.forEach((obj, objIdx) => {
        if (!showDebris && obj.object_type !== 'PAYLOAD') return;

        const isSelected = selectedObject?.norad_id === obj.norad_id;
        const isDebris = obj.object_type === 'DEBRIS' || obj.object_type === 'ROCKET_BODY';

        const rBase = 1.08 + ((objIdx % 6) / 5) * 0.24;
        const r = Math.max(MIN_OVERLAY_RADIUS, rBase);
        const pos = latLonRadiusToCartesian(
          obj.current_position.latitude,
          obj.current_position.longitude,
          r
        );

        const markerMat = new THREE.SpriteMaterial({
          map: isSelected
            ? textures.selectedGlow
            : isDebris
            ? textures.debrisDot
            : textures.satDot,
          transparent: true,
          opacity: isSelected ? 1.0 : 0.72,
          depthTest: true,
          depthWrite: false,
          sizeAttenuation: false,
          blending: isSelected ? THREE.AdditiveBlending : THREE.NormalBlending,
        });
        const markerSprite = new THREE.Sprite(markerMat);
        markerSprite.position.set(pos.x, pos.y, pos.z);
        const baseScale = isSelected ? 0.024 : isDebris ? 0.007 : 0.0095;
        markerSprite.scale.set(baseScale, baseScale, 1);
        markerSprite.renderOrder = 5;
        markerSprite.userData = { spaceObject: obj };
        objectsGroup.add(markerSprite);

        if (showOrbits && (obj.object_type === 'PAYLOAD' || isSelected)) {
          const orbitPts = buildOrbitPoints(
            obj.current_position.latitude,
            obj.current_position.longitude,
            obj.inclination_deg,
            r,
            96
          );
          orbitDescriptors.push({
            pts: orbitPts,
            isSelected,
            opacity: isSelected ? 0.3 : 0.22,
          });
        }
      });

      if (showOrbits) {
        for (let i = 0; i < SUPPLEMENTAL_ORBITS.length && orbitDescriptors.length < 11; i++) {
          const preset = SUPPLEMENTAL_ORBITS[i];
          const pts = buildOrbitPoints(preset.lat, preset.lon, preset.inc, preset.radius, 96);
          orbitDescriptors.push({
            pts,
            isSelected: false,
            opacity: preset.opacity,
          });
        }

        const movingDots: AnimatedOrbitSat[] = [];
        orbitDescriptors.forEach((desc, idx) => {
          const orbitGeo = new THREE.BufferGeometry().setFromPoints(desc.pts);
          const orbitColor = new THREE.Color(desc.isSelected ? 0xffe2a8 : 0xe6b866);
          const orbitMat = new THREE.ShaderMaterial({
            uniforms: {
              uColor: { value: orbitColor },
              uBaseOpacity: { value: desc.opacity },
              uOrbitDimFactor: orbitDimUniformRef.current,
            },
            vertexShader: ORBIT_LINE_VERTEX_SHADER,
            fragmentShader: ORBIT_LINE_FRAGMENT_SHADER,
            transparent: true,
            depthTest: true,
            depthWrite: false,
          });
          const orbitLine = new THREE.Line(orbitGeo, orbitMat);
          orbitLine.renderOrder = 4;
          orbitsGroup.add(orbitLine);

          if (idx % 2 === 0 && movingDots.length < 6) {
            const dotMat = new THREE.SpriteMaterial({
              map: textures.satDot,
              transparent: true,
              opacity: 0.78,
              depthTest: true,
              depthWrite: false,
              sizeAttenuation: false,
            });
            const dotSprite = new THREE.Sprite(dotMat);
            dotSprite.scale.set(0.0085, 0.0085, 1);
            const initialPhase = (idx * 0.19) % 1;
            const ptIdx = Math.floor(initialPhase * (desc.pts.length - 1));
            dotSprite.position.copy(desc.pts[ptIdx]);
            dotSprite.renderOrder = 5;
            orbitsGroup.add(dotSprite);
            movingDots.push({
              sprite: dotSprite,
              points: desc.pts,
              phase: initialPhase,
              speed: 0.012 + (idx % 5) * 0.005,
            });
          }
        });
        ambientOrbitSatsRef.current = movingDots;
      }

      const seenPrimaryIds = new Set<number>();
      conjunctions.forEach((conj) => {
        if (conj.miss_distance_km > 15.0) return;
        const primary = objects.find((o) => o.norad_id === conj.primary_object.norad_id);
        if (!primary || seenPrimaryIds.has(primary.norad_id)) return;
        seenPrimaryIds.add(primary.norad_id);

        const pos = latLonRadiusToCartesian(
          primary.current_position.latitude,
          primary.current_position.longitude,
          MIN_OVERLAY_RADIUS
        );

        const dotMat = new THREE.SpriteMaterial({
          map: textures.hazardDot,
          transparent: true,
          opacity: 0.85,
          depthTest: true,
          depthWrite: false,
          sizeAttenuation: false,
        });
        const dotSprite = new THREE.Sprite(dotMat);
        dotSprite.position.set(pos.x, pos.y, pos.z);
        dotSprite.scale.set(0.01, 0.01, 1);
        dotSprite.renderOrder = 5;
        hazardsGroup.add(dotSprite);
      });
    }, [objects, conjunctions, selectedObject, showOrbits, showDebris]);

    return (
      <div
        className={`scene transition-opacity duration-500 ${
          earthLoaded ? 'opacity-100' : 'opacity-0'
        } ${className}`}
      >
        {webglUnavailable ? (
          <div className="relative z-10 w-full h-full flex items-center justify-end pr-8 pointer-events-none">
            <div className="w-72 h-72 rounded-full border border-[var(--line)] bg-[var(--bg)] flex flex-col items-start justify-center text-left p-8">
              <span className="text-[13px] text-[var(--gold)]">2D fallback active</span>
              <p className="text-[13px] text-[var(--text-2)] mt-2">
                WebGL is unavailable in this environment. Orbital telemetry remains active.
              </p>
            </div>
          </div>
        ) : (
          <div
            ref={mountRef}
            className="earth-canvas-mask w-full h-full pointer-events-none"
          />
        )}

        {/* Persistent fixed hit area for orbit drag/marker clicks when Overview is active */}
        <div
          ref={hitLayerRef}
          aria-label="Interactive 3D Earth globe — drag to rotate, click satellite markers to inspect"
          className={`fixed top-[88px] right-0 bottom-0 left-0 md:left-[38%] z-[1] ${
            interactive ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none'
          }`}
        />

        {/* Hover Tooltip */}
        {interactive && hoveredObject && (
          <div className="panel-warm fixed top-24 left-6 sm:left-10 z-30 px-4 py-3 text-[13px] max-w-xs pointer-events-none">
            <div className="font-light text-[var(--gold)]">{hoveredObject.name}</div>
            <div className="text-[var(--text-2)] mt-1 space-y-0.5 font-data">
              <div>NORAD ID {hoveredObject.norad_id}</div>
              <div>Altitude {hoveredObject.current_position.altitude_km.toFixed(0)} km</div>
              <div>
                {formatCoordinates(
                  hoveredObject.current_position.latitude,
                  hoveredObject.current_position.longitude
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
);

export const Globe3DView = React.memo(Globe3DViewBase);
Globe3DView.displayName = 'Globe3DView';

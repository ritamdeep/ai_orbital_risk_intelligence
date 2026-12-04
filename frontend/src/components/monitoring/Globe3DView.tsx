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
import { latLonRadiusToCartesian, trueScaleRadius } from '../../utils/solarPosition';
import {
  ATMOSPHERE_FRAGMENT_SHADER,
  ATMOSPHERE_VERTEX_SHADER,
  ORBIT_LINE_FRAGMENT_SHADER,
  ORBIT_LINE_VERTEX_SHADER,
  createMarkerGlowTexture,
  createRingTexture,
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
  /** Middle-column transparent hit-area element used for drag/zoom & camera centering */
  hitAreaRef?: React.RefObject<HTMLDivElement | null>;
  /** Fires whenever zoom limits change so +/- controls can reflect boundaries */
  onZoomLimitsChange?: (limits: GlobeZoomLimits) => void;
  className?: string;
}

interface PulseRingEntry {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  phase: number;
}

interface SharedSpriteTextures {
  satGlow: THREE.CanvasTexture;
  selectedGlow: THREE.CanvasTexture;
  debrisGlow: THREE.CanvasTexture;
  hazardGlow: THREE.CanvasTexture;
  selectedRing: THREE.CanvasTexture;
  hazardRing: THREE.CanvasTexture;
}

interface ZoomBounds {
  minDistance: number;
  maxDistance: number;
  defaultDistance: number;
}

const EARTH_RADIUS = 1.0;
const CLOUDS_RADIUS = EARTH_RADIUS * 1.01;
const ATMOSPHERE_RADIUS = EARTH_RADIUS * 1.04;
const MIN_OVERLAY_RADIUS = CLOUDS_RADIUS + 0.015;
const EARTH_SEGMENTS = 96;
const OVERLAY_SPHERE_SEGMENTS = 64;
const CAMERA_FOV_DEG = 40;

// Earth rotates +0.0005 rad/frame, clouds +0.0007 rad/frame (normalized to 60 fps)
const EARTH_ROT_RAD_PER_FRAME = 0.0005;
const CLOUD_ROT_RAD_PER_FRAME = 0.0007;

// Initial orientation: Africa & Indian Ocean facing camera (+38 deg E longitude)
const INITIAL_EARTH_ROT_Y = -((38 + 90) * Math.PI) / 180;

const REMOTE_DAY_FALLBACK = 'https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg';
const REMOTE_BUMP_FALLBACK = 'https://unpkg.com/three-globe/example/img/earth-topology.png';
const REMOTE_WATER_FALLBACK = 'https://unpkg.com/three-globe/example/img/earth-water.png';

function configureTexture(
  tex: THREE.Texture,
  maxAnisotropy: number,
  isColorMap: boolean
): THREE.Texture {
  tex.colorSpace = isColorMap ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function loadTextureWithFallback(
  loader: THREE.TextureLoader,
  urls: string[],
  maxAnisotropy: number,
  isColorMap: boolean
): Promise<{ texture: THREE.Texture; url: string }> {
  return new Promise((resolve, reject) => {
    const attempt = (index: number) => {
      if (index >= urls.length) {
        reject(new Error('All texture sources failed'));
        return;
      }
      const url = urls[index];
      loader.load(
        url,
        (tex) => resolve({ texture: configureTexture(tex, maxAnisotropy, isColorMap), url }),
        undefined,
        () => attempt(index + 1)
      );
    };
    attempt(0);
  });
}

function computeZoomBounds(width: number, height: number): ZoomBounds {
  const fovRad = (CAMERA_FOV_DEG * Math.PI) / 180;
  const halfFov = fovRad / 2;
  const aspect = Math.max(0.22, width / Math.max(height, 1));
  const tanV = Math.tan(halfFov);
  // Constrain by vertical section height on desktop and also keep inside viewport width on portrait mobile
  const effTan = Math.min(tanV, tanV * aspect * 1.02);

  // Exact perspective distance where sphere diameter = fraction * viewport dimension
  const distForFraction = (fraction: number) =>
    EARTH_RADIUS * Math.sqrt(1 + 1 / Math.pow(fraction * effTan, 2));

  // Min distance: globe diameter ≈ 90% of section height, capped so it is never bigger than the visible viewport
  const visibleViewportH =
    typeof window !== 'undefined' ? Math.max(320, window.innerHeight - 76) : height;
  const maxDiameterPx = Math.min(height * 0.9, visibleViewportH * 0.9);
  const maxFraction = Math.max(0.55, Math.min(0.9, maxDiameterPx / Math.max(height, 1)));
  const minDistance = distForFraction(maxFraction);

  // Max distance: globe diameter ≈ 35% of section height
  const maxDistance = distForFraction(0.35);

  // Default view: globe diameter ≈ 55–65% of section height (~60%)
  const formulaBase = (EARTH_RADIUS / Math.sin(halfFov)) * 1.35;
  const targetSixty = distForFraction(0.58);
  const defaultDistance = Math.min(
    maxDistance,
    Math.max(minDistance * 1.22, Math.max(formulaBase, targetSixty))
  );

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

export const Globe3DView = forwardRef<Globe3DViewHandle, Globe3DViewProps>(
  (
    {
      objects,
      conjunctions,
      selectedObject,
      onSelectObject,
      showOrbits = true,
      showDebris = true,
      autoRotate = true,
      hitAreaRef,
      onZoomLimitsChange,
      className = '',
    },
    ref
  ) => {
    const mountRef = useRef<HTMLDivElement>(null);
    const [hoveredObject, setHoveredObject] = useState<SpaceObjectSummary | null>(null);
    const [webglUnavailable, setWebglUnavailable] = useState<boolean>(false);

    // Persistent refs for Three.js objects across prop updates
    const objectsGroupRef = useRef<THREE.Group | null>(null);
    const orbitsGroupRef = useRef<THREE.Group | null>(null);
    const hazardsGroupRef = useRef<THREE.Group | null>(null);
    const pulseRingsRef = useRef<PulseRingEntry[]>([]);
    const spriteTexturesRef = useRef<SharedSpriteTextures | null>(null);

    // Smooth camera zoom refs
    const targetDistanceRef = useRef<number>(4.6);
    const zoomBoundsRef = useRef<ZoomBounds>({
      minDistance: 3.2,
      maxDistance: 7.9,
      defaultDistance: 4.6,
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
      zoomIn: () => {
        setTargetZoomDistance(targetDistanceRef.current * 0.8);
      },
      zoomOut: () => {
        setTargetZoomDistance(targetDistanceRef.current * 1.25);
      },
      resetZoom: () => {
        setTargetZoomDistance(zoomBoundsRef.current.defaultDistance);
      },
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      let disposed = false;

      const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      prefersReducedMotionRef.current = motionQuery.matches;
      const handleMotionChange = (ev: MediaQueryListEvent) => {
        prefersReducedMotionRef.current = ev.matches;
      };
      motionQuery.addEventListener?.('change', handleMotionChange);

      // 1. Transparent WebGLRenderer (no clear color fill, sRGB output)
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

      const initRect = container.getBoundingClientRect();
      const initW = Math.max(1, initRect.width || window.innerWidth);
      const initH = Math.max(1, initRect.height || window.innerHeight);

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(initW, initH, false);
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;

      // Full-section transparent canvas (pointer-events: none so surrounding UI stays clickable)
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

      // 2. Scene (strictly transparent — no scene.background) & Camera
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, initW / initH, 0.05, 100);

      // 3. Natural NASA Blue Marble Lighting: front-left sun + soft ambient so shadow side isn't pure black
      const sunDirection = new THREE.Vector3(-4.2, 1.8, 6.2).normalize();
      const sunLight = new THREE.DirectionalLight(0xffffff, 2.2);
      sunLight.position.copy(sunDirection).multiplyScalar(10);
      scene.add(sunLight);

      const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.15);
      scene.add(ambientLight);

      // 4. Earth Group (holds Earth + Earth-fixed satellites/orbits/hazards) oriented to Africa & Indian Ocean
      const earthGroup = new THREE.Group();
      earthGroup.rotation.y = INITIAL_EARTH_ROT_Y;
      scene.add(earthGroup);

      // Earth Sphere (96x96 segments, MeshPhongMaterial with shininess 15 & matte land / ocean specular)
      const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, EARTH_SEGMENTS, EARTH_SEGMENTS);
      const earthMat = new THREE.MeshPhongMaterial({
        color: new THREE.Color(0x1b4d89), // gentle oceanic base while Blue Marble loads
        specular: new THREE.Color('#333333'),
        shininess: 15,
      });
      const earthMesh = new THREE.Mesh(earthGeo, earthMat);
      earthMesh.renderOrder = 0;
      earthGroup.add(earthMesh);

      // 5. Cloud Layer (r = 1.01, 64x64 segments, transparent alpha, drifts faster than Earth)
      const cloudsGeo = new THREE.SphereGeometry(
        CLOUDS_RADIUS,
        OVERLAY_SPHERE_SEGMENTS,
        OVERLAY_SPHERE_SEGMENTS
      );
      const cloudsMat = new THREE.MeshPhongMaterial({
        color: 0xffffff,
        specular: new THREE.Color(0x000000),
        shininess: 0,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const cloudsMesh = new THREE.Mesh(cloudsGeo, cloudsMat);
      cloudsMesh.rotation.y = INITIAL_EARTH_ROT_Y;
      cloudsMesh.visible = false;
      cloudsMesh.renderOrder = 1;
      scene.add(cloudsMesh);

      // 6. Single Thin Fresnel Atmosphere Glow (r = 1.04, 64x64, BackSide, AdditiveBlending, #5fb4ff)
      const atmoGeo = new THREE.SphereGeometry(
        ATMOSPHERE_RADIUS,
        OVERLAY_SPHERE_SEGMENTS,
        OVERLAY_SPHERE_SEGMENTS
      );
      const atmoMat = new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: sunDirection },
        },
        vertexShader: ATMOSPHERE_VERTEX_SHADER,
        fragmentShader: ATMOSPHERE_FRAGMENT_SHADER,
        side: THREE.BackSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
      atmoMesh.renderOrder = 2;
      scene.add(atmoMesh);

      // 7. Shared Compact Sprite Textures & Earth-Fixed Overlay Groups (rendered above cloud layer)
      const spriteTextures: SharedSpriteTextures = {
        satGlow: createMarkerGlowTexture('#22d3ee', 'rgba(6, 182, 212, 0.42)'),
        selectedGlow: createMarkerGlowTexture('#67e8f9', 'rgba(34, 211, 238, 0.58)'),
        debrisGlow: createMarkerGlowTexture('#fbbf24', 'rgba(245, 158, 11, 0.42)'),
        hazardGlow: createMarkerGlowTexture('#fb7185', 'rgba(244, 63, 94, 0.52)'),
        selectedRing: createRingTexture('#67e8f9', 'rgba(34, 211, 238, 0.85)'),
        hazardRing: createRingTexture('#f43f5e', 'rgba(244, 63, 94, 0.85)'),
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

      // 8. OrbitControls attached to middle-column hit-area (damping 0.08, no pan, custom scroll-safe zoom)
      const interactionEl = hitAreaRef?.current || container;
      const controls = new OrbitControls(camera, interactionEl);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.enablePan = false;
      controls.enableZoom = false; // Handled below so page scroll is never hijacked
      controls.rotateSpeed = 0.55;
      controls.target.set(0, 0, 0);

      // 9. Layout, Camera ViewOffset Centering & Dynamic Zoom Bounds (recomputed on ResizeObserver)
      let cameraInitialized = false;

      const syncCameraAndSize = () => {
        if (disposed) return;
        const rect = container.getBoundingClientRect();
        const w = Math.max(1, rect.width);
        const h = Math.max(1, rect.height);

        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;

        const hitEl = hitAreaRef?.current;
        if (hitEl) {
          const hitRect = hitEl.getBoundingClientRect();
          if (hitRect.width > 0 && hitRect.height > 0) {
            const canvasCenterX = rect.left + w / 2;
            const canvasCenterY = rect.top + h / 2;
            const hitCenterX = hitRect.left + hitRect.width / 2;
            const hitCenterY = hitRect.top + hitRect.height / 2;
            const offsetX = hitCenterX - canvasCenterX;
            const offsetY = hitCenterY - canvasCenterY;
            camera.setViewOffset(w, h, -offsetX, -offsetY, w, h);
          } else {
            camera.clearViewOffset();
          }
        } else {
          camera.clearViewOffset();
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
          // Position slightly south of equator (-12 deg) so Africa, Indian Ocean & Antarctica match Blue Marble
          camera.position.set(
            0,
            -0.21 * nextBounds.defaultDistance,
            0.978 * nextBounds.defaultDistance
          );
          camera.lookAt(0, 0, 0);
          controls.update();
        } else {
          const span = Math.max(0.001, prevBounds.maxDistance - prevBounds.minDistance);
          const ratio = Math.max(0, Math.min(1, (targetDistanceRef.current - prevBounds.minDistance) / span));
          const nextDist =
            nextBounds.minDistance + ratio * (nextBounds.maxDistance - nextBounds.minDistance);
          targetDistanceRef.current = nextDist;
          camera.position.setLength(nextDist);
        }

        emitZoomLimits(targetDistanceRef.current, nextBounds);
      };

      syncCameraAndSize();

      // 10. Load Self-Hosted NASA Blue Marble, Relief, Water Specular & Cloud Textures (with full anisotropy)
      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      const isMobile =
        window.innerWidth < 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
      const use4K = !isMobile && renderer.capabilities.maxTextureSize >= 4096;

      const dayCandidates = use4K
        ? ['/textures/earth-day.jpg', '/textures/earth_day_2048.jpg', REMOTE_DAY_FALLBACK]
        : ['/textures/earth_day_2048.jpg', '/textures/earth-day.jpg', REMOTE_DAY_FALLBACK];

      const managedTextures: THREE.Texture[] = [];
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');

      loadTextureWithFallback(loader, dayCandidates, maxAnisotropy, true)
        .then(({ texture }) => {
          if (disposed) {
            texture.dispose();
            return;
          }
          managedTextures.push(texture);
          earthMat.color.setHex(0xffffff);
          earthMat.map = texture;
          earthMat.needsUpdate = true;
        })
        .catch(() => {});

      loadTextureWithFallback(
        loader,
        ['/textures/earth-water.jpg', '/textures/earth_specular_2048.jpg', REMOTE_WATER_FALLBACK],
        maxAnisotropy,
        false
      )
        .then(({ texture }) => {
          if (disposed) {
            texture.dispose();
            return;
          }
          managedTextures.push(texture);
          earthMat.specularMap = texture;
          earthMat.needsUpdate = true;
        })
        .catch(() => {});

      loadTextureWithFallback(
        loader,
        ['/textures/earth_normal_2048.jpg', REMOTE_BUMP_FALLBACK],
        maxAnisotropy,
        false
      )
        .then(({ texture, url }) => {
          if (disposed) {
            texture.dispose();
            return;
          }
          managedTextures.push(texture);
          if (url.includes('normal')) {
            earthMat.normalMap = texture;
            earthMat.normalScale = new THREE.Vector2(0.32, 0.32);
          } else {
            earthMat.bumpMap = texture;
            earthMat.bumpScale = 0.03;
          }
          earthMat.needsUpdate = true;
        })
        .catch(() => {});

      loadTextureWithFallback(loader, ['/textures/earth_clouds_1024.png'], maxAnisotropy, true)
        .then(({ texture }) => {
          if (disposed) {
            texture.dispose();
            return;
          }
          managedTextures.push(texture);
          cloudsMat.map = texture;
          cloudsMat.needsUpdate = true;
          cloudsMesh.visible = true;
        })
        .catch(() => {});

      // 11. Scroll-Safe Wheel Zoom + Pointer Picking on Middle-Column Hit Area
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

      // Only wheel-zoom when Ctrl/Cmd is held OR user clicked the globe; never hijack normal page scroll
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

      // 12. Animation Loop (pauses when tab hidden or section off-screen)
      let rafId: number | null = null;
      let isInViewport = true;
      let lastTimestamp = performance.now();
      let elapsedSec = 0;

      const animate = (now: number) => {
        if (disposed || document.hidden || !isInViewport) {
          rafId = null;
          return;
        }
        rafId = requestAnimationFrame(animate);

        const dtSec = Math.min((now - lastTimestamp) / 1000, 0.1);
        lastTimestamp = now;
        elapsedSec += dtSec;

        const frameScale = dtSec * 60;

        // Earth +0.0005 rad/frame & clouds +0.0007 rad/frame when Auto-Rotate is enabled
        if (!prefersReducedMotionRef.current) {
          if (autoRotateRef.current) {
            earthGroup.rotation.y += EARTH_ROT_RAD_PER_FRAME * frameScale;
            cloudsMesh.rotation.y += CLOUD_ROT_RAD_PER_FRAME * frameScale;
          } else {
            // Subtle living cloud drift even when Earth auto-rotation is paused
            cloudsMesh.rotation.y += (CLOUD_ROT_RAD_PER_FRAME - EARTH_ROT_RAD_PER_FRAME) * frameScale;
          }
        }

        // Smoothly lerp camera distance toward targetDistance (for +/- buttons & wheel zoom)
        controls.update();
        const currentDist = camera.position.length();
        const targetDist = targetDistanceRef.current;
        if (Math.abs(targetDist - currentDist) > 0.0005) {
          const lerpAlpha = 1 - Math.exp(-dtSec * 9.0);
          const nextDist = currentDist + (targetDist - currentDist) * lerpAlpha;
          camera.position.setLength(nextDist);
        }

        // Compact pulsing close-approach halos (~50% tighter than previous build)
        const rings = pulseRingsRef.current;
        if (rings.length > 0 && !prefersReducedMotionRef.current) {
          for (let i = 0; i < rings.length; i++) {
            const entry = rings[i];
            const cycle = (elapsedSec * 0.72 + entry.phase) % 1.0;
            const s = 0.021 + cycle * 0.034;
            entry.sprite.scale.set(s, s, 1);
            entry.material.opacity = (1.0 - cycle) * 0.78;
          }
        }

        renderer.render(scene, camera);
      };

      const startLoop = () => {
        if (disposed || document.hidden || !isInViewport || rafId !== null) return;
        lastTimestamp = performance.now();
        rafId = requestAnimationFrame(animate);
      };

      const stopLoop = () => {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      };

      const handleVisibilityChange = () => {
        if (document.hidden) {
          stopLoop();
        } else {
          startLoop();
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);

      const intersectionObserver =
        typeof IntersectionObserver !== 'undefined'
          ? new IntersectionObserver(
              (entries) => {
                const visible = entries.some((entry) => entry.isIntersecting);
                isInViewport = visible;
                if (visible) {
                  startLoop();
                } else {
                  stopLoop();
                  globeActiveForWheel = false;
                }
              },
              { threshold: 0.02 }
            )
          : null;
      intersectionObserver?.observe(container);

      startLoop();

      // 13. ResizeObserver on full section & middle hit area
      const resizeObserver = new ResizeObserver(syncCameraAndSize);
      resizeObserver.observe(container);
      if (hitAreaRef?.current && hitAreaRef.current !== container) {
        resizeObserver.observe(hitAreaRef.current);
      }
      window.addEventListener('resize', syncCameraAndSize);

      return () => {
        disposed = true;
        if (rafId !== null) cancelAnimationFrame(rafId);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        document.removeEventListener('pointerdown', onDocumentPointerDown);
        intersectionObserver?.disconnect();
        motionQuery.removeEventListener?.('change', handleMotionChange);
        resizeObserver.disconnect();
        window.removeEventListener('resize', syncCameraAndSize);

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
        pulseRingsRef.current = [];

        earthGeo.dispose();
        earthMat.dispose();
        cloudsGeo.dispose();
        cloudsMat.dispose();
        atmoGeo.dispose();
        atmoMat.dispose();

        managedTextures.forEach((t) => t.dispose());
        Object.values(spriteTextures).forEach((t) => t.dispose());
        spriteTexturesRef.current = null;

        if (canvas.parentNode) {
          canvas.parentNode.removeChild(canvas);
        }
        renderer.dispose();
      };
    }, [hitAreaRef]);

    // Sync satellite/debris markers (~50% smaller glows) & orbit lines strictly above cloud layer
    useEffect(() => {
      const objectsGroup = objectsGroupRef.current;
      const orbitsGroup = orbitsGroupRef.current;
      const hazardsGroup = hazardsGroupRef.current;
      const textures = spriteTexturesRef.current;
      if (!objectsGroup || !orbitsGroup || !hazardsGroup || !textures) return;

      disposeGroupChildren(objectsGroup);
      disposeGroupChildren(orbitsGroup);
      disposeGroupChildren(hazardsGroup);
      const nextPulseRings: PulseRingEntry[] = [];

      objects.forEach((obj) => {
        if (!showDebris && obj.object_type !== 'PAYLOAD') return;

        const isSelected = selectedObject?.norad_id === obj.norad_id;
        const isDebris = obj.object_type === 'DEBRIS' || obj.object_type === 'ROCKET_BODY';

        // Always render above the r = 1.01 cloud layer
        const r = Math.max(MIN_OVERLAY_RADIUS, trueScaleRadius(obj.current_position.altitude_km));
        const pos = latLonRadiusToCartesian(
          obj.current_position.latitude,
          obj.current_position.longitude,
          r
        );

        const markerMat = new THREE.SpriteMaterial({
          map: isSelected
            ? textures.selectedGlow
            : isDebris
            ? textures.debrisGlow
            : textures.satGlow,
          transparent: true,
          depthTest: true,
          depthWrite: false,
          sizeAttenuation: false,
          blending: THREE.AdditiveBlending,
        });
        const markerSprite = new THREE.Sprite(markerMat);
        markerSprite.position.set(pos.x, pos.y, pos.z);
        // Shrunk ~50% from previous sizes (0.044 / 0.036 / 0.028 -> 0.022 / 0.018 / 0.014)
        const baseScale = isSelected ? 0.022 : isDebris ? 0.014 : 0.018;
        markerSprite.scale.set(baseScale, baseScale, 1);
        markerSprite.renderOrder = 4;
        markerSprite.userData = { spaceObject: obj };
        objectsGroup.add(markerSprite);

        if (isSelected) {
          const ringMat = new THREE.SpriteMaterial({
            map: textures.selectedRing,
            transparent: true,
            opacity: 0.9,
            depthTest: true,
            depthWrite: false,
            sizeAttenuation: false,
            blending: THREE.AdditiveBlending,
          });
          const ringSprite = new THREE.Sprite(ringMat);
          ringSprite.position.set(pos.x, pos.y, pos.z);
          ringSprite.scale.set(0.034, 0.034, 1);
          ringSprite.renderOrder = 4;
          objectsGroup.add(ringSprite);
        }

        if (showOrbits && (obj.object_type === 'PAYLOAD' || isSelected)) {
          const avgAlt = (obj.perigee_km + obj.apogee_km) / 2;
          const orbitRadius = Math.max(MIN_OVERLAY_RADIUS, trueScaleRadius(avgAlt));
          const orbitPts = buildOrbitPoints(
            obj.current_position.latitude,
            obj.current_position.longitude,
            obj.inclination_deg,
            orbitRadius,
            96
          );
          const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPts);
          const orbitColor = new THREE.Color(
            isSelected ? 0x67e8f9 : isDebris ? 0xfbbf24 : 0x38bdf8
          );
          const orbitMat = new THREE.ShaderMaterial({
            uniforms: {
              uColor: { value: orbitColor },
              uBaseOpacity: { value: isSelected ? 0.62 : 0.28 },
            },
            vertexShader: ORBIT_LINE_VERTEX_SHADER,
            fragmentShader: ORBIT_LINE_FRAGMENT_SHADER,
            transparent: true,
            depthTest: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          const orbitLine = new THREE.Line(orbitGeo, orbitMat);
          orbitLine.renderOrder = 3;
          orbitsGroup.add(orbitLine);
        }
      });

      // Compact pulsing crimson close-approach markers above cloud layer
      const seenPrimaryIds = new Set<number>();
      conjunctions.forEach((conj) => {
        const primary = objects.find((o) => o.norad_id === conj.primary_object.norad_id);
        if (!primary || seenPrimaryIds.has(primary.norad_id)) return;
        seenPrimaryIds.add(primary.norad_id);

        const r = Math.max(
          MIN_OVERLAY_RADIUS,
          trueScaleRadius(primary.current_position.altitude_km)
        );
        const pos = latLonRadiusToCartesian(
          primary.current_position.latitude,
          primary.current_position.longitude,
          r
        );

        const coreMat = new THREE.SpriteMaterial({
          map: textures.hazardGlow,
          transparent: true,
          depthTest: true,
          depthWrite: false,
          sizeAttenuation: false,
          blending: THREE.AdditiveBlending,
        });
        const coreSprite = new THREE.Sprite(coreMat);
        coreSprite.position.set(pos.x, pos.y, pos.z);
        coreSprite.scale.set(0.021, 0.021, 1);
        coreSprite.renderOrder = 4;
        hazardsGroup.add(coreSprite);

        [0.0, 0.5].forEach((phase) => {
          const ringMat = new THREE.SpriteMaterial({
            map: textures.hazardRing,
            transparent: true,
            opacity: 0.72,
            depthTest: true,
            depthWrite: false,
            sizeAttenuation: false,
            blending: THREE.AdditiveBlending,
          });
          const ringSprite = new THREE.Sprite(ringMat);
          ringSprite.position.set(pos.x, pos.y, pos.z);
          ringSprite.scale.set(0.034, 0.034, 1);
          ringSprite.renderOrder = 4;
          hazardsGroup.add(ringSprite);
          nextPulseRings.push({ sprite: ringSprite, material: ringMat, phase });
        });
      });

      pulseRingsRef.current = nextPulseRings;
    }, [objects, conjunctions, selectedObject, showOrbits, showDebris]);

    return (
      <div
        className={`absolute inset-0 w-full h-full pointer-events-none select-none ${className}`}
      >
        {/* Full-Section Transparent WebGL Canvas or Graceful Fallback */}
        {webglUnavailable ? (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-72 h-72 rounded-full bg-gradient-to-br from-[#1b4d89] via-[#0c2748] to-[#030b1a] flex flex-col items-start justify-center text-left p-8">
              <span className="type-label text-cyan-300">2D Fallback Active</span>
              <p className="text-xs text-[#b4c6dc] mt-2">
                WebGL rendering is unavailable in this environment. Orbital telemetry remains active.
              </p>
            </div>
          </div>
        ) : (
          <div
            ref={mountRef}
            className="absolute inset-0 w-full h-full pointer-events-none"
          />
        )}

        {/* Hover Tooltip (floats cleanly above canvas) */}
        {hoveredObject && (
          <div className="glass-fade-popover absolute top-24 left-1/2 -translate-x-1/2 z-30 px-4 py-3 text-xs max-w-xs pointer-events-none">
            <div className="flex items-center justify-between space-x-3 mb-1.5">
              <span className="font-body font-semibold text-cyan-300 text-sm">
                {hoveredObject.name}
              </span>
              <span className="text-[10px] font-sans font-semibold uppercase tracking-[0.06em] px-2 py-0.5 rounded-full bg-white/[0.08] text-slate-200">
                {hoveredObject.object_type}
              </span>
            </div>
            <div className="text-[#b4c6dc] space-y-1 text-xs">
              <div>
                NORAD ID:{' '}
                <span className="text-white font-data font-semibold">
                  #{hoveredObject.norad_id}
                </span>
              </div>
              <div>
                Altitude:{' '}
                <span className="text-white font-data font-semibold">
                  {hoveredObject.current_position.altitude_km.toFixed(0)} km
                </span>
              </div>
              <div>
                Coord:{' '}
                <span className="text-slate-200 font-data">
                  {formatCoordinates(
                    hoveredObject.current_position.latitude,
                    hoveredObject.current_position.longitude
                  )}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
);

Globe3DView.displayName = 'Globe3DView';

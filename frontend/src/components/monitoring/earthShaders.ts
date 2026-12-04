import * as THREE from 'three';

/**
 * Shaders & sprite texture generators for ASTRAVIGIL's NASA Blue Marble Earth globe:
 * 1. Atmosphere: Single thin BackSide Fresnel glow at r = 1.04, AdditiveBlending, soft blue (#5fb4ff).
 * 2. Orbit lines: Clean depth-faded orbital trajectories rendered above the cloud layer.
 * 3. Compact marker glow & ring sprite textures (~50% tighter than previous build).
 */

export const ATMOSPHERE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const ATMOSPHERE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uSunDir;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    // BackSide Fresnel shell at r = 1.04 around Earth (r = 1.0):
    // Visible rim spans viewCos = 0.0 (outer edge, fades to 0) -> ~0.275 (Earth horizon limb).
    vec3 N = normalize(vWorldNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPosition);
    vec3 sunDir = normalize(uSunDir);

    float viewCos = max(0.0, dot(-N, viewDir));
    float rim = clamp(viewCos / 0.275, 0.0, 1.0);

    // Smooth single atmospheric haze peak right along the Earth horizon, zero hard edge
    float haze = pow(rim, 3.0) * 0.78;
    float sunBias = mix(0.32, 1.0, smoothstep(-0.35, 0.45, dot(N, sunDir)));

    // Soft photographic Blue Marble limb tint (#5fb4ff)
    vec3 atmoColor = vec3(0.373, 0.706, 1.0);
    float alpha = clamp(haze * sunBias, 0.0, 0.88);

    gl_FragColor = vec4(atmoColor * alpha, alpha);
  }
`;

export const ORBIT_LINE_VERTEX_SHADER = /* glsl */ `
  varying float vNearFactor;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vec3 toCam = normalize(cameraPosition);
    vec3 radial = normalize(worldPos.xyz);
    // +1 on camera-facing hemisphere, -1 on far side of Earth
    vNearFactor = dot(radial, toCam);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const ORBIT_LINE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uBaseOpacity;

  varying float vNearFactor;

  void main() {
    float depthFade = mix(0.22, 1.0, smoothstep(-0.65, 0.45, vNearFactor));
    float alpha = uBaseOpacity * depthFade;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

/**
 * Create a compact, sharp radial-glow sprite texture for satellite/debris markers.
 */
export function createMarkerGlowTexture(innerHex: string, outerRgba: string): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 1, cx, cx, cx);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.22, innerHex);
    grad.addColorStop(0.50, outerRgba);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create a fine ring sprite texture for selected satellite / close-approach halos.
 */
export function createRingTexture(strokeColor: string, glowColor: string): THREE.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    ctx.clearRect(0, 0, size, size);
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 6;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cx, cx - 14, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

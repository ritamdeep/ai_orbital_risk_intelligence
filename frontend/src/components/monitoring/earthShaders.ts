import * as THREE from 'three';

/**
 * Sun direction defined in CAMERA (view) space:
 * upper-right, slightly toward the viewer so a warm lit crescent (~35-45% bright)
 * stays anchored on screen while Earth and clouds rotate beneath it.
 */
export const SUN_DIR_VIEW = new THREE.Vector3(0.75, 0.35, 0.25).normalize();

export const EARTH_SURFACE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vUv = uv;
    vNormalDir = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const EARTH_SURFACE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uDayMap;
  uniform sampler2D uNightMap;
  uniform sampler2D uWaterMap;
  uniform sampler2D uNormalMap;
  uniform sampler2D uCloudMap;
  uniform vec3 uSunDir;
  uniform float uHasDayMap;
  uniform float uHasNightMap;
  uniform float uHasWaterMap;
  uniform float uHasNormalMap;
  uniform float uHasCloudMap;
  uniform float uCloudOffsetU;
  uniform float uBumpScale;
  uniform float uCityLightScale;

  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  // 5-octave procedural FBM noise fallback when cloud texture is unavailable
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  float fbmClouds5(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise3(p);
      p = p * 2.03 + vec3(13.1, 7.7, 5.3);
      a *= 0.5;
    }
    return smoothstep(0.5, 0.8, v);
  }

  float computePoleFade(vec3 localDir) {
    float latDeg = degrees(asin(clamp(abs(localDir.y), 0.0, 1.0)));
    return 1.0 - smoothstep(70.0, 88.0, latDeg);
  }

  float sampleCloudAlpha(vec2 uv, vec3 localDir, float poleFade, float mipBias) {
    if (uHasCloudMap > 0.5) {
      float cloudLuma = texture2D(uCloudMap, vec2(fract(uv.x), clamp(uv.y, 0.002, 0.998)), mipBias).r;
      return smoothstep(0.28, 0.90, cloudLuma) * 0.45 * poleFade;
    }
    return fbmClouds5(localDir * 3.6) * 0.45 * poleFade;
  }

  void main() {
    vec3 geomN = normalize(vWorldNormal);
    vec3 sunDir = normalize(uSunDir);
    vec3 viewDir = normalize(cameraPosition - vWorldPosition);
    float poleFade = computePoleFade(vNormalDir);

    // Apply NASA topography normal relief (bumpScale ~0.03), faded cleanly near poles
    vec3 N = geomN;
    if (uHasNormalMap > 0.5) {
      vec3 up = abs(geomN.y) < 0.995 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
      vec3 tangent = normalize(cross(up, geomN));
      vec3 bitangent = cross(geomN, tangent);
      vec3 mapN = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
      mapN.xy *= uBumpScale * 12.0 * poleFade;
      N = normalize(tangent * mapN.x + bitangent * mapN.y + geomN * max(0.3, mapN.z));
    }

    float geomNdotL = dot(geomN, sunDir);
    float ndotl = dot(N, sunDir);

    // Smooth day/night terminator gradient with no separate colored stripe
    float dayFactor = smoothstep(-0.12, 0.22, geomNdotL);

    vec3 rawDay = uHasDayMap > 0.5
      ? texture2D(uDayMap, vUv).rgb
      : vec3(0.08, 0.07, 0.06);

    float waterMask = uHasWaterMap > 0.5
      ? texture2D(uWaterMap, vUv).r
      : smoothstep(0.02, 0.14, rawDay.b - rawDay.r);

    // Warm natural continents (brown/olive, slightly desaturated) vs deep blue-black oceans
    vec3 oceanColor = rawDay * vec3(0.28, 0.34, 0.50);
    float landLuma = dot(rawDay, vec3(0.299, 0.587, 0.114));
    vec3 desatLand = mix(vec3(landLuma), rawDay, 0.78);
    vec3 landColor = clamp(desatLand * 0.92, 0.0, 1.0) * vec3(1.05, 0.97, 0.85);
    vec3 surfaceAlbedo = mix(landColor, oceanColor, clamp(waterMask, 0.0, 1.0));

    float lambert = max(0.0, ndotl);
    vec3 sunTint = vec3(1.0, 0.851, 0.627);

    // Faint warm gray-blue earthshine (#2a2530, ~0.05) so night continents/oceans stay subtly legible
    vec3 earthshineAmbient = vec3(0.165, 0.145, 0.188) * 0.05;

    // Matte surface (roughness ~0.9, faint 0.05 sheen on oceans)
    vec3 halfVec = normalize(sunDir + viewDir);
    float oceanSpec = pow(max(0.0, dot(N, halfVec)), 14.0) * waterMask * 0.05 * lambert;

    // Soft blurred cloud shadows offset slightly away from SUN_DIR (<= 10% darkening on day side)
    vec3 localUp = abs(geomN.y) < 0.995 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 eastVec = normalize(cross(localUp, geomN));
    vec2 shadowOffsetUv = vec2(-dot(sunDir, eastVec) * 0.006, -sunDir.y * 0.004);
    vec2 cloudUvHere = vec2(fract(vUv.x - uCloudOffsetU), vUv.y);
    vec2 cloudUvShadow = vec2(fract(vUv.x - uCloudOffsetU + shadowOffsetUv.x), clamp(vUv.y + shadowOffsetUv.y, 0.002, 0.998));

    float shadowCloud = sampleCloudAlpha(cloudUvShadow, vNormalDir, poleFade, 3.0) * 2.2;
    float cloudShadowFactor = 1.0 - 0.10 * clamp(shadowCloud, 0.0, 1.0) * dayFactor;

    vec3 dayColor = (surfaceAlbedo * 0.44 * (earthshineAmbient + sunTint * (lambert * 1.15)) + sunTint * oceanSpec) * cloudShadowFactor;

    // Night side city lights: boost dim cities across India, China, Europe, Middle East, Africa, Brazil, Japan
    float cloudAlphaHere = sampleCloudAlpha(cloudUvHere, vNormalDir, poleFade, 1.0);
    float cloudDimming = 1.0 - cloudAlphaHere * 0.3;

    vec3 rawNight = uHasNightMap > 0.5
      ? texture2D(uNightMap, vUv).rgb
      : vec3(0.0);
    // Subtract deep navy JPEG background [4,6,21] without thresholding dim city lights
    vec3 cleanNight = max(vec3(0.0), rawNight - vec3(0.018, 0.022, 0.07));
    vec3 boosted = pow(cleanNight, vec3(0.6)) * 2.4;
    float cityLuma = dot(boosted, vec3(0.35, 0.50, 0.15));
    vec3 goldTint = mix(vec3(1.0, 0.663, 0.302), vec3(1.0, 0.784, 0.471), clamp(cityLuma * 0.45, 0.0, 1.0));
    float twilightMask = 1.0 - smoothstep(-0.12, 0.12, geomNdotL);
    vec3 nightLights = goldTint * cityLuma * twilightMask * cloudDimming * uCityLightScale;

    // Night earthshine keeps dark hemisphere above flat black
    vec3 nightBase = surfaceAlbedo * vec3(0.165, 0.145, 0.188) * 0.42 + earthshineAmbient * 0.45 + nightLights;

    vec3 finalColor = mix(nightBase, dayColor, dayFactor);
    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

/**
 * Second blurred additive glow pass for city lights (mip bias ~2.5, intensity ~0.5).
 */
export const NIGHT_BLOOM_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vNormalDir = normalize(position);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const NIGHT_BLOOM_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uNightMap;
  uniform sampler2D uCloudMap;
  uniform float uHasCloudMap;
  uniform float uCloudOffsetU;
  uniform vec3 uSunDir;
  uniform float uCityLightScale;

  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying vec3 vWorldNormal;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 sunDir = normalize(uSunDir);
    float ndotl = dot(N, sunDir);
    float twilightMask = 1.0 - smoothstep(-0.12, 0.12, ndotl);
    if (twilightMask <= 0.005) discard;

    // Sample blurred mip level 2.5 directly for soft city cluster halo
    vec3 rawNight = texture2D(uNightMap, vUv, 2.5).rgb;
    vec3 cleanNight = max(vec3(0.0), rawNight - vec3(0.018, 0.022, 0.07));
    vec3 boosted = pow(cleanNight, vec3(0.6)) * 2.4;
    float lum = dot(boosted, vec3(0.35, 0.50, 0.15));

    float latDeg = degrees(asin(clamp(abs(vNormalDir.y), 0.0, 1.0)));
    float poleFade = 1.0 - smoothstep(70.0, 88.0, latDeg);

    float cloudAlpha = 0.0;
    if (uHasCloudMap > 0.5) {
      float cloudLuma = texture2D(uCloudMap, vec2(fract(vUv.x - uCloudOffsetU), vUv.y), 1.0).r;
      cloudAlpha = smoothstep(0.28, 0.90, cloudLuma) * 0.45 * poleFade;
    }

    vec3 haloColor = vec3(1.0, 0.72, 0.36) * lum * 0.5 * twilightMask * (1.0 - cloudAlpha * 0.3) * uCityLightScale;
    gl_FragColor = vec4(haloColor, 1.0);
  }
`;

/**
 * Thin, soft warm-white clouds at 1.012x Earth radius:
 * Blurred slightly (mip bias 1.0), lower contrast, max alpha 0.5,
 * visible only on day side fading cleanly across terminator and near poles (70..88 deg).
 */
export const CLOUD_LAYER_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vNormalDir = normalize(position);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const CLOUD_LAYER_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uCloudMap;
  uniform float uHasCloudMap;
  uniform vec3 uSunDir;

  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying vec3 vWorldNormal;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  float fbmClouds5(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise3(p);
      p = p * 2.03 + vec3(13.1, 7.7, 5.3);
      a *= 0.5;
    }
    return smoothstep(0.5, 0.8, v);
  }

  void main() {
    float latDeg = degrees(asin(clamp(abs(vNormalDir.y), 0.0, 1.0)));
    float poleFade = 1.0 - smoothstep(70.0, 88.0, latDeg);

    float cloudAlpha = 0.0;
    if (uHasCloudMap > 0.5) {
      float cloudLuma = texture2D(uCloudMap, vUv, 1.0).r;
      cloudAlpha = smoothstep(0.28, 0.90, cloudLuma) * 0.45 * poleFade;
    } else {
      cloudAlpha = fbmClouds5(vNormalDir * 3.6) * 0.45 * poleFade;
    }

    vec3 N = normalize(vWorldNormal);
    vec3 sunDir = normalize(uSunDir);
    float ndotl = dot(N, sunDir);
    float dayFactor = smoothstep(-0.12, 0.22, ndotl);
    float lambert = max(0.0, ndotl);

    // Warm white lit only on day side, fading cleanly across terminator (no colored stripe)
    vec3 cloudColor = vec3(1.0, 0.945, 0.863) * (0.28 + 0.72 * lambert);
    float finalAlpha = min(0.5, cloudAlpha * dayFactor);
    if (finalAlpha < 0.004) discard;
    gl_FragColor = vec4(cloudColor, finalAlpha);
  }
`;

/**
 * Single seamless BackSide atmosphere shell at radius 1.025x:
 * Hugs the planet limb with zero gap and fades outward cleanly (pow(..., 3.0)),
 * warm gold (~0.20) on sunlit side, faint earthshine rim (~0.06) on dark side.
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
    vec3 N = normalize(vWorldNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPosition);
    vec3 sunDir = normalize(uSunDir);

    // At BackSide radius 1.025, dot(-N, viewDir) reaches sqrt(1 - (1/1.025)^2) = 0.2195 right at Earth's surface limb,
    // decaying to 0 smoothly at the outer 1.025 shell boundary.
    float viewCos = max(0.0, dot(-N, viewDir));
    float edgeT = clamp(viewCos / 0.2195, 0.0, 1.0);
    float falloff = pow(edgeT, 3.0);

    float sunDot = dot(N, sunDir);
    float sunSide = smoothstep(-0.18, 0.5, sunDot);

    vec3 warmSunRim = vec3(1.0, 0.78, 0.48);
    vec3 darkSideRim = vec3(0.45, 0.44, 0.56);

    vec3 rimColor = mix(darkSideRim, warmSunRim, sunSide);
    float rimOpacity = mix(0.06, 0.20, sunSide);
    float alpha = clamp(falloff * rimOpacity, 0.0, 0.22);

    gl_FragColor = vec4(rimColor * alpha, alpha);
  }
`;

export const ORBIT_LINE_VERTEX_SHADER = /* glsl */ `
  varying float vNearFactor;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vec3 toCam = normalize(cameraPosition);
    vec3 radial = normalize(worldPos.xyz);
    vNearFactor = dot(radial, toCam);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const ORBIT_LINE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uBaseOpacity;
  uniform float uOrbitDimFactor;

  varying float vNearFactor;

  void main() {
    // Dim the far side behind Earth cleanly to 40% of its base opacity
    float depthFade = mix(0.40, 1.0, smoothstep(-0.35, 0.35, vNearFactor));
    float alpha = uBaseOpacity * depthFade * uOrbitDimFactor;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export function createMarkerDotTexture(hex: string): THREE.CanvasTexture {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.arc(cx, cx, cx * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft 12px-equivalent radial glow sprite for the selected satellite in gold.
 */
export function createSelectedGoldGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 2, cx, cx, cx);
    grad.addColorStop(0, 'rgba(255, 226, 168, 1)');
    grad.addColorStop(0.28, 'rgba(230, 184, 102, 0.65)');
    grad.addColorStop(0.65, 'rgba(230, 184, 102, 0.14)');
    grad.addColorStop(1, 'rgba(230, 184, 102, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

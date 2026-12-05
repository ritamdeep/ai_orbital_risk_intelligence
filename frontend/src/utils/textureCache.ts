import * as THREE from 'three';

const texturePromiseCache = new Map<string, Promise<THREE.Texture>>();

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

/**
 * Module-level texture cache: loads each texture URL at most once per session
 * and never disposes/reloads it across toggles or navigation.
 */
export function loadCachedTexture(
  urls: string[],
  maxAnisotropy: number,
  isColorMap: boolean
): Promise<THREE.Texture> {
  const cacheKey = `${urls.join('|')}::${isColorMap ? 'srgb' : 'data'}`;
  const existing = texturePromiseCache.get(cacheKey);
  if (existing) {
    return existing;
  }

  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');

  const promise = new Promise<THREE.Texture>((resolve, reject) => {
    const attempt = (idx: number) => {
      if (idx >= urls.length) {
        texturePromiseCache.delete(cacheKey);
        reject(new Error(`All texture sources failed: ${urls.join(', ')}`));
        return;
      }
      loader.load(
        urls[idx],
        (tex) => resolve(configureTexture(tex, maxAnisotropy, isColorMap)),
        undefined,
        () => attempt(idx + 1)
      );
    };
    attempt(0);
  });

  texturePromiseCache.set(cacheKey, promise);
  return promise;
}

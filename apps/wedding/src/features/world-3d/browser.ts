/**
 * True for Safari's WebKit engine: desktop Safari and every iOS/iPadOS browser
 * (iOS Chrome/Firefox are WebKit too). Safari runs WebGL through ANGLE on Metal,
 * where full-screen post-processing and soft shadow filtering cost far more than in Chrome,
 * so the 3D world uses a lighter render profile there.
 */
export function isSafariWebKit(userAgent: string, maxTouchPoints = 0): boolean {
  if (!userAgent) return false;
  const isIOS =
    /iPad|iPhone|iPod/.test(userAgent) ||
    // iPadOS 13+ reports a desktop Mac user agent; touch points give it away
    (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  if (isIOS) return true;
  return (
    /Safari\//.test(userAgent) &&
    !/Chrome\/|Chromium\/|CriOS\/|FxiOS\/|Edg\/|EdgiOS\/|OPR\/|Android/.test(userAgent)
  );
}

/** Browser-side wrapper; false during SSR */
export function detectSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  return isSafariWebKit(navigator.userAgent, navigator.maxTouchPoints ?? 0);
}

export interface RenderProfile {
  /** [min, max] device pixel ratio for the R3F canvas */
  dpr: [number, number];
  /** Screen-space ambient occlusion pass (the heaviest pass in the composer) */
  ambientOcclusion: boolean;
  /** SMAA edge smoothing pass inside the composer */
  smaa: boolean;
  /** Post-processing composer (Bloom, Vignette, …) at all */
  postProcessing: boolean;
  contactShadowResolution: number;
  shadowMapSize: number;
  shadowBlurSamples: number;
  powerPreference: WebGLPowerPreference;
}

export type RenderQuality = 'high' | 'medium' | 'low';

/** Pure render settings per quality tier, with a lighter profile for Safari/WebKit */
export function getRenderProfile(quality: RenderQuality, safari: boolean): RenderProfile {
  if (safari) {
    return {
      dpr: quality === 'high' ? [1, 1.25] : [1, 1],
      ambientOcclusion: false,
      smaa: false,
      postProcessing: quality === 'high',
      contactShadowResolution: 512,
      shadowMapSize: quality === 'high' ? 1024 : 512,
      shadowBlurSamples: 8,
      powerPreference: 'default',
    };
  }
  return {
    dpr: quality === 'high' ? [1, 2] : quality === 'medium' ? [1, 1.5] : [1, 1],
    ambientOcclusion: quality !== 'low',
    smaa: quality !== 'low',
    postProcessing: quality !== 'low',
    contactShadowResolution: quality === 'high' ? 1024 : 512,
    shadowMapSize: quality === 'high' ? 2048 : 1024,
    shadowBlurSamples: 16,
    powerPreference: 'high-performance',
  };
}

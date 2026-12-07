'use client';

import { createContext, useContext, useEffect, useMemo } from 'react';
import { createProceduralTextureBundle, type ProceduralTextureBundle } from './textures';

const TextureContext = createContext<ProceduralTextureBundle | null>(null);

export function WorldTextureProvider({ children }: { children: React.ReactNode }) {
  const bundle = useMemo(() => createProceduralTextureBundle(), []);

  useEffect(() => {
    return () => {
      bundle.dispose();
    };
  }, [bundle]);

  return <TextureContext.Provider value={bundle}>{children}</TextureContext.Provider>;
}

export function useWorldTextures(): ProceduralTextureBundle {
  const ctx = useContext(TextureContext);
  if (!ctx) {
    throw new Error('useWorldTextures must be used inside WorldTextureProvider');
  }
  return ctx;
}

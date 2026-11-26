export interface EmbeddedAsset {
  mime: string;
  base64: string;
}

// Populated automatically during `npm run build:win` before `bun build --compile`.
export const EMBEDDED_ASSETS: Record<string, EmbeddedAsset> = {};

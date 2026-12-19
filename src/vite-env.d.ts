/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_RETRO_URL?: string;
}

declare module "*.md?raw" {
  const content: string;
  export default content;
}

declare module "*.md" {
  const content: string;
  export default content;
}

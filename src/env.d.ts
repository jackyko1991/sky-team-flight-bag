/// <reference types="svelte" />
/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  readonly VITE_REPO_URL?: string;
  /** Official live-sync server (Flight Bag Sync API v1). Empty: no official server, sync defaults to off. */
  readonly VITE_SYNC_URL?: string;
}

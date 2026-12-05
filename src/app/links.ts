/** Full URL that opens the join screen for a flight code (for QR codes). */
export function joinUrl(code: string): string {
  return `${location.origin}${import.meta.env.BASE_URL}#/join/${encodeURIComponent(code)}`;
}

/** Set by CI from the GitHub repository (VITE_REPO_URL); empty in local builds. */
export const REPO_URL: string = import.meta.env.VITE_REPO_URL ?? '';

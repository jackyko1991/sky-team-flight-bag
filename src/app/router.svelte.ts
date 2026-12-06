/** Hash router: works on GitHub Pages with no server rewrites, and offline. */
function parse(): string[] {
  return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
}

/** prev = the route before this one, for back buttons that return where you came from. */
export const route = $state<{ parts: string[]; prev: string | null }>({ parts: parse(), prev: null });

/** Shared UI state that lives above pages (the slide-in menu). */
/** menu: the drawer; room: the room QR modal. */
export const ui = $state<{ menu: boolean; room: boolean }>({ menu: false, room: false });

window.addEventListener('hashchange', () => {
  route.prev = route.parts.join('/');
  route.parts = parse();
  ui.menu = false;
  window.scrollTo(0, 0);
});

export function go(path: string): void {
  location.hash = '#/' + path.replace(/^\//, '');
}

export function href(path: string): string {
  return '#/' + path.replace(/^\//, '');
}

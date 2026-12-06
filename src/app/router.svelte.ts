/** Hash router: works on GitHub Pages with no server rewrites, and offline. */
function parse(): string[] {
  return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
}

/** prev = the route before this one, for back buttons that return where you came from. */
export const route = $state<{ parts: string[]; prev: string | null }>({ parts: parse(), prev: null });

/** Shared UI state that lives above pages (the slide-in menu). */
/** menu: the drawer; room: the room QR modal. */
export const ui = $state<{ menu: boolean; room: boolean }>({ menu: false, room: false });

/** Set by go(path, { room: true }): open the room modal on arrival instead of closing it. */
let openRoomOnArrival = false;

window.addEventListener('hashchange', () => {
  route.prev = route.parts.join('/');
  route.parts = parse();
  ui.menu = false;
  // Changing page closes the room modal, unless the navigation asked for it.
  ui.room = openRoomOnArrival;
  openRoomOnArrival = false;
  window.scrollTo(0, 0);
});

export function go(path: string, o: { room?: boolean } = {}): void {
  const hash = '#/' + path.replace(/^\//, '');
  if (location.hash === hash) { if (o.room) ui.room = true; return; }
  openRoomOnArrival = !!o.room;
  location.hash = hash;
}

export function href(path: string): string {
  return '#/' + path.replace(/^\//, '');
}

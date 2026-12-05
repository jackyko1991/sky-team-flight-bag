/** Hash router: works on GitHub Pages with no server rewrites, and offline. */
function parse(): string[] {
  return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
}

export const route = $state<{ parts: string[] }>({ parts: parse() });

/** Shared UI state that lives above pages (the slide-in menu). */
export const ui = $state<{ menu: boolean }>({ menu: false });

window.addEventListener('hashchange', () => {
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

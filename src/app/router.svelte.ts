/** Hash router: works on GitHub Pages with no server rewrites, and offline. */
function parse(): string[] {
  return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
}

export const route = $state<{ parts: string[] }>({ parts: parse() });

window.addEventListener('hashchange', () => {
  route.parts = parse();
  window.scrollTo(0, 0);
});

export function go(path: string): void {
  location.hash = '#/' + path.replace(/^\//, '');
}

export function href(path: string): string {
  return '#/' + path.replace(/^\//, '');
}

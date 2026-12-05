const HOLE = /\{\{\s*([\w.$]+)\s*\}\}/;
const HOLES = /\{\{\s*([\w.$]+)\s*\}\}/g;
const get = (scope, p) => p.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope);
const fill = (str, scope) => str.replace(HOLES, (_, p) => { const v = get(scope, p); return v == null ? '' : String(v); });
function proc(node, scope, parent) {
  if (node.nodeType === 3) { parent.appendChild(document.createTextNode(fill(node.nodeValue, scope))); return; }
  if (node.nodeType !== 1) return;
  const tag = node.tagName.toLowerCase();
  if (tag === 'sc-for') {
    const m = (node.getAttribute('list') || '').match(HOLE);
    const list = (m && get(scope, m[1])) || [];
    const as = node.getAttribute('as');
    list.forEach((it) => node.childNodes.forEach((c) => proc(c, { ...scope, [as]: it }, parent)));
    return;
  }
  if (tag === 'sc-if') {
    const m = (node.getAttribute('value') || '').match(HOLE);
    if (m && get(scope, m[1])) node.childNodes.forEach((c) => proc(c, scope, parent));
    return;
  }
  const el = document.createElementNS(node.namespaceURI, node.localName);
  for (const a of node.attributes) {
    if (a.name.toLowerCase() === 'onclick') { const m = a.value.match(HOLE); const fn = m && get(scope, m[1]); if (typeof fn === 'function') el.addEventListener('click', fn); continue; }
    el.setAttribute(a.name, fill(a.value, scope));
  }
  node.childNodes.forEach((c) => proc(c, scope, el));
  parent.appendChild(el);
}
window.DCLogic = class { constructor(p) { this.props = p; this.state = {}; } setState(p) { this.state = { ...this.state, ...p }; window.__render(); } };
window.__boot = (Component) => {
  const comp = new Component({});
  const tpl = document.getElementById('tpl');
  window.__render = () => { const root = document.getElementById('root'); root.innerHTML = ''; const vals = comp.renderVals(); tpl.content.childNodes.forEach((c) => proc(c, vals, root)); };
  window.__render();
};

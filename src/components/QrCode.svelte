<script lang="ts">
  import qrcode from 'qrcode-generator';
  let { text, size = 196, label }: { text: string; size?: number; label: string } = $props();

  const cells = $derived.by(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    const on: { x: number; y: number }[] = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) on.push({ x, y });
    return { n, on };
  });
</script>

<svg width={size} height={size} viewBox="-2 -2 {cells.n + 4} {cells.n + 4}" shape-rendering="crispEdges" role="img" aria-label={label}>
  <rect x="-2" y="-2" width={cells.n + 4} height={cells.n + 4} fill="#fff" />
  {#each cells.on as c (c.y * 1000 + c.x)}<rect x={c.x} y={c.y} width="1" height="1" fill="#1b2a5c" />{/each}
</svg>

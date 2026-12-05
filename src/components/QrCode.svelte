<script lang="ts">
  import qrcode from 'qrcode-generator';

  let { text, size = 180 }: { text: string; size?: number } = $props();

  const svg = $derived.by(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  });
</script>

<!-- Generated locally from our own string: safe to inject. -->
<div class="qr" style:width="{size}px" style:height="{size}px" aria-label={text}>{@html svg}</div>

<style>
  .qr { background: #fff; border-radius: 8px; padding: 6px; }
  .qr :global(svg) { width: 100%; height: 100%; display: block; }
</style>

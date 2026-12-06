<script lang="ts">
  /**
   * Camera QR scanner. Uses the browser's BarcodeDetector where there is one,
   * otherwise jsQR (loaded only when needed, e.g. Safari on iPhone and iPad).
   * Calls onresult with the decoded text once, then stops the camera.
   */
  import { onDestroy, onMount } from 'svelte';
  import { tx } from '../i18n/i18n.svelte';

  let { onresult, onclose }: { onresult: (text: string) => void; onclose: () => void } = $props();

  let video: HTMLVideoElement;
  let error = $state('');
  let stream: MediaStream | null = null;
  let raf = 0;
  let done = false;

  type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

  function stop(): void {
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  }

  onMount(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      error = tx('This browser can’t open the camera here. Type the code instead.', '此瀏覽器無法在這裡開啟相機，請輸入代碼。');
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch {
      error = tx('No camera access. Allow the camera for this site, or type the code.', '無法使用相機。請允許此網站使用相機，或輸入代碼。');
      return;
    }
    video.srcObject = stream;
    await video.play().catch(() => {});

    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    let detector: Detector | null = null;
    if (BD) { try { detector = new BD({ formats: ['qr_code'] }); } catch { detector = null; } }
    const jsQR = detector ? null : (await import('jsqr')).default;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const tick = async (): Promise<void> => {
      if (done || !stream) return;
      if (video.readyState >= 2 && video.videoWidth) {
        let text = '';
        if (detector) {
          const found = await detector.detect(video).catch(() => []);
          text = found[0]?.rawValue ?? '';
        } else if (jsQR && ctx) {
          // Scan a downscaled frame: fast enough on phones, still reads a code held close.
          const s = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
          canvas.width = Math.round(video.videoWidth * s);
          canvas.height = Math.round(video.videoHeight * s);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          text = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data ?? '';
        }
        if (text) { done = true; stop(); onresult(text); return; }
      }
      raf = requestAnimationFrame(() => void tick());
    };
    void tick();
  });

  onDestroy(stop);
</script>

<div class="scan" role="dialog" aria-label={tx('Scan QR code', '掃描 QR 碼')}>
  <div class="view">
    <!-- svelte-ignore a11y_media_has_caption -->
    <video bind:this={video} playsinline muted></video>
    <span class="frame" aria-hidden="true"></span>
  </div>
  {#if error}<p class="err" role="alert">{error}</p>{:else}<p class="hint">{tx('Point at the QR code on the host’s Boarding screen', '對準主機登機畫面上的 QR 碼')}</p>{/if}
  <button class="btn close" onclick={() => { stop(); onclose(); }}>{tx('Cancel', '取消')}</button>
</div>

<style>
  .scan { position: fixed; inset: 0; z-index: 40; background: #0b1426; color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; padding: calc(16px + var(--safe-t)) 16px calc(16px + var(--safe-b)); }
  .view { position: relative; width: min(86vw, 60vh, 420px); aspect-ratio: 1; border-radius: 20px; overflow: hidden; background: #000; }
  video { width: 100%; height: 100%; object-fit: cover; }
  .frame { position: absolute; inset: 14%; border: 3px solid #f6c343; border-radius: 16px; box-shadow: 0 0 0 999px #0006; }
  .hint, .err { max-width: 420px; text-align: center; font: 600 0.9rem/1.4 var(--font); }
  .err { color: #f6c343; }
  .close { min-width: 160px; background: #fff; color: var(--ink); }
</style>

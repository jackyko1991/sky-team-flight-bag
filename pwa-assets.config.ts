import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#f7f4ec' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#f7f4ec' } },
  },
  images: ['public/icon.svg'],
});

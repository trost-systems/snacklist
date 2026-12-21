import { Buffer } from 'node:buffer';
// The same Lottie file drives the one-off master renders and both social cuts.
import { animation, palette } from './motion.mjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
export async function makePlayer(page, variant = 'outro', data = animation(variant)) {
  await page.addScriptTag({ path: require.resolve('lottie-web/build/player/lottie_light.min.js') });
  await page.evaluate(
    async ({ data, paper }) => {
      const host = document.createElement('div');
      document.body.appendChild(host);
      const player = globalThis.lottie.loadAnimation({
        container: host,
        renderer: 'svg',
        loop: false,
        autoplay: false,
        animationData: data,
        rendererSettings: { viewBoxOnly: true },
      });
      if (!player.isLoaded) await new Promise((resolve) => player.addEventListener('DOMLoaded', resolve));
      player.setSubframe(false);
      const svg = host.querySelector('svg');
      const stage = document.createElement('canvas');
      const ctx = stage.getContext('2d');
      globalThis.motionFrame = async (frame, width, height, side, format) => {
        player.goToAndStop(frame, true);
        const root = svg.cloneNode(true);
        root.setAttribute('width', side);
        root.setAttribute('height', side);
        root.removeAttribute('style');
        const code = new XMLSerializer().serializeToString(root);
        if (format === 'svg') return code;
        const image = new Image();
        image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(code);
        await image.decode();
        stage.width = width;
        stage.height = height;
        if (format !== 'alpha') {
          ctx.fillStyle = paper;
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(image, (width - side) / 2, (height - side) / 2, side, side);
        return stage.toDataURL(format === 'jpeg' ? 'image/jpeg' : 'image/png', 0.962).split(',')[1];
      };
    },
    { data, paper: palette(variant === 'dark' ? 'dark' : 'light', 'surface') },
  );
  return {
    data,
    frame: async (...args) => {
      const value = await page.evaluate((args) => globalThis.motionFrame(...args), args);
      return Buffer.from(value, args.at(-1) === 'svg' ? 'utf8' : 'base64');
    },
  };
}

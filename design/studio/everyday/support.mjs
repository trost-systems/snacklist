// Read the same 358 px scene at three system text sizes. Keep the two
// fixtures in separate languages, including their paper and ink colours.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { encodeFrame } from '../entry/captures.mjs';
import { checkedFrame } from '../products/recording.mjs';

export const sizes = [100, 150, 200];

export function supportFrames(folder) {
  const frames = {};
  for (const [language, theme, mode] of [['de', 'pickle', 'light'], ['en', 'berry', 'dark']]) {
    for (const size of sizes) {
      const prefix = `support-${theme}-${mode}-${language}-358-${(size / 100).toFixed(1)}-`;
      const report = `report-${theme}-358-${language}-${size / 100}-`;
      const capture = (name, products = []) => {
        const path = join(folder, name + '.png');
        const png = checkedFrame(path, products);
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1074, 2340], path);
        return encodeFrame(path, 716, 88, '1074x2199+0+141');
      };
      // The marked picture is embedded in the editor. Verify its original
      // list too, where the dedicated product drawings are still visible.
      const source = capture(report + 'source', ['oat-milk', 'soap']);
      frames[language + '-' + size] = [
        ['hub', 'form', 'error'].map(name => capture(prefix + name)),
        ['attached', 'shake', 'included'].map(name => capture(prefix + name)),
        [capture(report + 'review'), source, capture(report + 'revised')],
      ];
    }
  }
  return frames;
}

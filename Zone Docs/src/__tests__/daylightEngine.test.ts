import { describe, expect, it } from 'vitest';
import { applyDaylight, inpaint, meanLuminance } from '../utils/daylightEngine';

function fill(width: number, height: number, red: number, green: number, blue: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let offset = 0; offset < data.length; offset += 4) {
    data[offset] = red;
    data[offset + 1] = green;
    data[offset + 2] = blue;
    data[offset + 3] = 255;
  }
  return data;
}

describe('daylight engine', () => {
  it('lifts a dark night frame and lightens the top toward a day sky', () => {
    const width = 32;
    const height = 32;
    const src = fill(width, height, 8, 14, 32);
    const before = meanLuminance(src);
    const out = applyDaylight(src, width, height, 1, true);

    expect(meanLuminance(out)).toBeGreaterThan(before + 40);

    const top = 0;
    const bottom = ((height - 1) * width + Math.floor(width / 2)) * 4;
    expect(out[top + 2]).toBeGreaterThan(out[bottom + 2]);
    expect(out[top]).toBeGreaterThan(src[top]);
  });

  it('fills a marked pixel from its neighbors', () => {
    const width = 9;
    const height = 9;
    const src = fill(width, height, 240, 240, 240);
    const center = (4 * width + 4) * 4;
    src[center] = 0;
    src[center + 1] = 0;
    src[center + 2] = 0;
    const mask = new Uint8Array(width * height);
    mask[4 * width + 4] = 1;

    const out = inpaint(src, width, height, mask, 8);
    expect(out[center]).toBeGreaterThan(180);
    expect(out[center + 1]).toBeGreaterThan(180);
    expect(out[center + 2]).toBeGreaterThan(180);
    expect(out[0]).toBe(240);
  });
});

/** On-device night lift and marked-area fill. No network and no upload. */

export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const span = edge1 - edge0;
  if (span === 0) return value >= edge1 ? 1 : 0;
  const t = clamp01((value - edge0) / span);
  return t * t * (3 - 2 * t);
}

/**
 * Lift a dark photo toward daylight.
 * The person-sized oval near the lower middle is brightened but not replaced by sky.
 */
export function applyDaylight(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  strength: number,
  paintSky: boolean
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src.length);
  const amount = clamp01(strength);
  const lift = 0.58 * amount;
  const xScale = width <= 1 ? 1 : width - 1;
  const yScale = height <= 1 ? 1 : height - 1;

  for (let y = 0; y < height; y += 1) {
    const yNorm = y / yScale;
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      let red = src[offset] / 255;
      let green = src[offset + 1] / 255;
      let blue = src[offset + 2] / 255;
      const lum = 0.299 * red + 0.587 * green + 0.114 * blue;

      let curve = lum;
      for (let step = 0; step < 4; step += 1) {
        curve = curve + lift * curve * (1 - curve);
      }
      const scale = lum > 0.001 ? curve / lum : 1;
      red = clamp01(red * scale);
      green = clamp01(green * scale);
      blue = clamp01(blue * scale);

      const shadow = 1 - curve;
      red = clamp01(red + 0.07 * amount * shadow);
      blue = clamp01(blue - 0.1 * amount * shadow);

      if (paintSky && amount > 0) {
        const xNorm = x / xScale;
        const dx = (xNorm - 0.5) / 0.32;
        const dy = (yNorm - 0.64) / 0.4;
        const subject = Math.exp(-(dx * dx + dy * dy));
        const skyBand = smoothstep(0.58, 0.12, yNorm);
        const wasDark = smoothstep(0.42, 0.05, lum);
        const skyMix = skyBand * wasDark * (1 - subject * 0.92) * (0.78 * amount);
        const skyRed = 0.53 + 0.38 * yNorm;
        const skyGreen = 0.76 + 0.1 * yNorm;
        const skyBlue = 0.96 - 0.18 * yNorm;
        red = red * (1 - skyMix) + skyRed * skyMix;
        green = green * (1 - skyMix) + skyGreen * skyMix;
        blue = blue * (1 - skyMix) + skyBlue * skyMix;
      }

      out[offset] = Math.round(clamp01(red) * 255);
      out[offset + 1] = Math.round(clamp01(green) * 255);
      out[offset + 2] = Math.round(clamp01(blue) * 255);
      out[offset + 3] = src[offset + 3];
    }
  }

  return out;
}

export function countMask(mask: Uint8Array): number {
  let total = 0;
  for (let index = 0; index < mask.length; index += 1) {
    if (mask[index]) total += 1;
  }
  return total;
}

/** Fill marked pixels from neighboring color. Stays on the device. */
export function inpaint(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  mask: Uint8Array,
  passes?: number
): Uint8ClampedArray {
  const holes = countMask(mask);
  if (holes === 0 || holes === width * height) {
    return new Uint8ClampedArray(src);
  }

  const rounds = passes ?? Math.min(72, Math.max(16, Math.ceil(Math.sqrt(holes)) * 3));
  let current = new Uint8ClampedArray(src);
  let next = new Uint8ClampedArray(src);

  for (let pass = 0; pass < rounds; pass += 1) {
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const pixel = y * width + x;
        const offset = pixel * 4;
        if (!mask[pixel]) {
          next[offset] = current[offset];
          next[offset + 1] = current[offset + 1];
          next[offset + 2] = current[offset + 2];
          next[offset + 3] = current[offset + 3];
          continue;
        }

        let red = 0;
        let green = 0;
        let blue = 0;
        let seen = 0;
        const neighbors = [
          [x - 1, y],
          [x + 1, y],
          [x, y - 1],
          [x, y + 1]
        ];
        for (let n = 0; n < neighbors.length; n += 1) {
          const nx = neighbors[n][0];
          const ny = neighbors[n][1];
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const nOffset = (ny * width + nx) * 4;
          red += current[nOffset];
          green += current[nOffset + 1];
          blue += current[nOffset + 2];
          seen += 1;
        }
        if (seen === 0) {
          next[offset] = current[offset];
          next[offset + 1] = current[offset + 1];
          next[offset + 2] = current[offset + 2];
          next[offset + 3] = current[offset + 3];
        } else {
          next[offset] = Math.round(red / seen);
          next[offset + 1] = Math.round(green / seen);
          next[offset + 2] = Math.round(blue / seen);
          next[offset + 3] = current[offset + 3];
        }
      }
    }
    const swap = current;
    current = next;
    next = swap;
  }

  return current;
}

export function meanLuminance(data: Uint8ClampedArray): number {
  let total = 0;
  const pixels = data.length / 4;
  for (let offset = 0; offset < data.length; offset += 4) {
    total += 0.299 * data[offset] + 0.587 * data[offset + 1] + 0.114 * data[offset + 2];
  }
  return pixels === 0 ? 0 : total / pixels;
}

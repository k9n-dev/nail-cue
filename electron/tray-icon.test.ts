import { describe, expect, it } from 'vitest';
import { renderTrayBitmap, type TrayIconState } from './tray-icon';

const states: TrayIconState[] = ['on', 'paused', 'off'];

function opaquePixels(buf: Buffer): number {
  let n = 0;
  for (let i = 3; i < buf.length; i += 4) if (buf[i] !== 0) n++;
  return n;
}

describe('renderTrayBitmap', () => {
  it('returns size*size*4 bytes with visible pixels for every state and style', () => {
    for (const size of [16, 32]) {
      for (const style of ['template', 'color'] as const) {
        for (const state of states) {
          const buf = renderTrayBitmap(state, size, style);
          expect(buf.length).toBe(size * size * 4);
          expect(opaquePixels(buf)).toBeGreaterThan(0);
        }
      }
    }
  });

  it('draws distinct shapes per state', () => {
    const [on, paused, off] = states.map((s) => renderTrayBitmap(s, 32, 'template'));
    expect(on!.equals(paused!)).toBe(false);
    expect(on!.equals(off!)).toBe(false);
    expect(paused!.equals(off!)).toBe(false);
  });

  it('template style is black on transparent', () => {
    const buf = renderTrayBitmap('on', 16, 'template');
    for (let i = 0; i < buf.length; i += 4) {
      expect([buf[i], buf[i + 1], buf[i + 2]]).toEqual([0, 0, 0]);
    }
  });

  it('colour style uses the deep brand colour with a white outline', () => {
    const buf = renderTrayBitmap('on', 32, 'color');
    const colours = new Set<string>();
    for (let i = 0; i < buf.length; i += 4) {
      if (buf[i + 3] !== 0) colours.add(`${buf[i + 2]},${buf[i + 1]},${buf[i]}`);
    }
    expect(colours).toEqual(new Set(['55,35,155', '255,255,255']));
  });

  it('the active badge adds coverage to the same fingertip', () => {
    expect(opaquePixels(renderTrayBitmap('on', 32, 'template'))).toBeGreaterThan(
      opaquePixels(renderTrayBitmap('off', 32, 'template')),
    );
  });

  it('draws the active dot (on) or pause bars (paused) top right, nothing there when off', () => {
    const topRight = (state: TrayIconState): number => {
      const size = 32;
      const buf = renderTrayBitmap(state, size, 'template');
      let n = 0;
      for (let y = 0; y < size * 0.3; y++) {
        for (let x = Math.ceil(size * 0.7); x < size; x++) if (buf[(y * size + x) * 4 + 3]! > 0) n++;
      }
      return n;
    };
    expect(topRight('on')).toBeGreaterThan(0);
    expect(topRight('paused')).toBeGreaterThan(0);
    expect(topRight('off')).toBe(0);
  });

  it('anti-aliases edges in template style (partial alpha present)', () => {
    const buf = renderTrayBitmap('off', 32, 'template');
    let partial = 0;
    for (let i = 3; i < buf.length; i += 4) if (buf[i]! > 0 && buf[i]! < 255) partial++;
    expect(partial).toBeGreaterThan(0);
  });
});

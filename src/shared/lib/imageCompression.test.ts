import { describe, expect, it } from 'vitest';
import { ValidationError } from './errors';
import { compressImage, fitWithin, isAcceptedImageType } from './imageCompression';

describe('NF-PERF-04: image size rules', () => {
  it('scales the longest edge down to 1600 px and keeps the aspect ratio', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(1000, 5000)).toEqual({ width: 320, height: 1600 });
  });

  it('never scales small images up', () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it('accepts JPG, PNG, WebP and GIF only', () => {
    expect(isAcceptedImageType('image/png')).toBe(true);
    expect(isAcceptedImageType('image/svg+xml')).toBe(false);
    expect(isAcceptedImageType('application/pdf')).toBe(false);
  });

  it('rejects unsupported files before decoding them', async () => {
    const svg = new Blob(['<svg/>'], { type: 'image/svg+xml' });
    await expect(compressImage(svg)).rejects.toBeInstanceOf(ValidationError);
  });
});

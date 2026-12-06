import type { Manifest, ManifestImage } from '../../../../core/api/api.types';

export function makeImage(overrides: Partial<ManifestImage> = {}): ManifestImage {
  return {
    id: 'x57',
    name: 'page_3_img_1.png',
    format: 'png',
    pages: [3],
    width: 1600,
    height: 900,
    bytes: 412330,
    thumbnail: 'data:image/jpeg;base64,AAAA',
    ...overrides,
  };
}

export function makeManifest(images: ManifestImage[]): Manifest {
  return {
    source: { filename: 'report.pdf', bytes: 1843200, pages: 12 },
    images,
    totals: {
      images: images.length,
      bytes: images.reduce((sum, image) => sum + image.bytes, 0),
    },
    warnings: [],
    truncated: false,
  };
}

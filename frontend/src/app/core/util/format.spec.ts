import {
  clampPercent,
  extraPagesLabel,
  formatBytes,
  formatDimensions,
  pageLabel,
  sourceLabel,
  zipNameFor,
} from './format';

function fileNamed(name: string): File {
  return new File(['%PDF-1.7'], name, { type: 'application/pdf' });
}

describe('formatBytes', () => {
  it('formats bytes below 1 KB', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
  });

  it('formats kilobytes with one decimal', () => {
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(412_330)).toBe('402.7 KB');
  });

  it('formats megabytes with one decimal and drops a trailing zero', () => {
    expect(formatBytes(4_404_019)).toBe('4.2 MB');
    expect(formatBytes(52_428_800)).toBe('50 MB');
  });

  it('guards invalid input', () => {
    expect(formatBytes(-1)).toBe('0 B');
    expect(formatBytes(Number.NaN)).toBe('0 B');
  });
});

describe('formatDimensions', () => {
  it('uses a multiplication sign', () => {
    expect(formatDimensions(1600, 900)).toBe('1600×900');
  });
});

describe('page labels', () => {
  it('labels the first page', () => {
    expect(pageLabel([3])).toBe('p. 3');
    expect(pageLabel([3, 7])).toBe('p. 3');
    expect(pageLabel([])).toBe('p. —');
  });

  it('summarizes extra pages', () => {
    expect(extraPagesLabel([3])).toBeNull();
    expect(extraPagesLabel([3, 7])).toBe('+1');
    expect(extraPagesLabel([3, 7, 9])).toBe('+2');
  });
});

describe('zipNameFor', () => {
  it('strips the final extension and appends _images.zip', () => {
    expect(zipNameFor(fileNamed('report.pdf'))).toBe('report_images.zip');
  });

  it('keeps earlier dots and case', () => {
    expect(zipNameFor(fileNamed('REPORT.V2.PDF'))).toBe('REPORT.V2_images.zip');
  });

  it('handles names without an extension and dotfiles', () => {
    expect(zipNameFor(fileNamed('report'))).toBe('report_images.zip');
    expect(zipNameFor(fileNamed('.pdf'))).toBe('.pdf_images.zip');
  });
});

describe('clampPercent', () => {
  it('rounds and clamps to 0–100', () => {
    expect(clampPercent(42.4)).toBe(42);
    expect(clampPercent(42.6)).toBe(43);
    expect(clampPercent(140)).toBe(100);
    expect(clampPercent(-3)).toBe(0);
    expect(clampPercent(Number.NaN)).toBe(0);
  });
});

describe('sourceLabel', () => {
  it('combines the file name and size', () => {
    expect(sourceLabel({ filename: 'report.pdf', bytes: 1_048_576 })).toBe('report.pdf · 1 MB');
  });
});

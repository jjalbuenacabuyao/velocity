import { formatBytes } from '../format-bytes';

describe('formatBytes', () => {
  it('renders whole bytes without a decimal', () => {
    expect(formatBytes(1)).toBe('1 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1023)).toBe('1023 B');
  });

  it('renders larger units to one decimal place', () => {
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
    expect(formatBytes(1024 * 1024 * 1024)).toBe('1.0 GB');
  });

  it('clamps at the largest known unit', () => {
    expect(formatBytes(1024 ** 4)).toBe('1024.0 GB');
    expect(formatBytes(1024 ** 5)).toBe('1048576.0 GB');
  });

  it('collapses zero and negative sizes', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(-1)).toBe('0 B');
  });
});

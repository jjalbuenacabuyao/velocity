import {
  COLORS,
  colorChipMapping,
  colorMapping,
  colorTextMapping,
} from '../color-mapping';

describe('colour mappings', () => {
  const mappings = {
    colorMapping,
    colorTextMapping,
    colorChipMapping,
  };

  it('offers a stable, duplicate-free palette', () => {
    expect(new Set(COLORS).size).toBe(COLORS.length);
    expect(COLORS).toContain('gray');
  });

  it.each(Object.entries(mappings))(
    '%s covers exactly the declared palette',
    (_name, mapping) => {
      // Templates fall back to `mapping['gray']`, so a colour present in COLORS
      // but missing here would silently render as grey.
      expect(Object.keys(mapping).sort()).toEqual([...COLORS].sort());
    },
  );

  it.each(Object.entries(mappings))(
    '%s names classes after their colour',
    (_name, mapping) => {
      for (const color of COLORS) {
        expect(mapping[color]).toContain(color);
      }
    },
  );

  it('keeps the three mappings distinct', () => {
    expect(colorMapping['red']).toBe('bg-red-500');
    expect(colorTextMapping['red']).toBe('text-red-500');
    expect(colorChipMapping['red']).toContain('border-red-300');
  });

  it('returns undefined for a colour outside the palette', () => {
    expect(colorMapping['chartreuse']).toBeUndefined();
  });
});

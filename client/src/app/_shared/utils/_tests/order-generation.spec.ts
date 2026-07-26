import {
  compareOrder,
  generateLexicographicalOrder,
} from '../order-generation';

describe('generateLexicographicalOrder', () => {
  it('seeds the first item with a mid-range key', () => {
    expect(generateLexicographicalOrder(null, null)).toBe('m');
  });

  it('appends after a last item', () => {
    const order = generateLexicographicalOrder('m', null);

    expect(compareOrder('m', order)).toBe(-1);
  });

  it('prepends before a first item', () => {
    const order = generateLexicographicalOrder(null, 'm');

    expect(compareOrder(order, 'm')).toBe(-1);
  });

  it('lands strictly between two neighbours', () => {
    const order = generateLexicographicalOrder('a', 'b');

    expect(compareOrder('a', order)).toBe(-1);
    expect(compareOrder(order, 'b')).toBe(-1);
  });

  it('keeps subdividing between adjacent keys without collapsing', () => {
    let low = 'a';
    const high = 'b';

    // Repeated insertion at the same point is the case that breaks naive
    // midpoint schemes — each result must stay strictly inside the interval.
    for (let i = 0; i < 20; i++) {
      const order = generateLexicographicalOrder(low, high);

      expect(compareOrder(low, order)).toBe(-1);
      expect(compareOrder(order, high)).toBe(-1);
      low = order;
    }
  });

  it('keeps a whole reordered list sorted', () => {
    const orders = [generateLexicographicalOrder(null, null)];

    // Insert at the front, at the back, and in the middle.
    orders.unshift(generateLexicographicalOrder(null, orders[0]));
    orders.push(generateLexicographicalOrder(orders[orders.length - 1], null));
    orders.splice(1, 0, generateLexicographicalOrder(orders[0], orders[1]));

    const sorted = [...orders].sort(compareOrder);
    expect(sorted).toEqual(orders);
    expect(new Set(orders).size).toBe(orders.length);
  });
});

describe('compareOrder', () => {
  it('orders by code unit, not by locale', () => {
    // This is the whole reason the helper exists: localeCompare puts 'h' before
    // 'V', but the generated keys are only consistent under code-unit ordering.
    expect(compareOrder('V', 'h')).toBe(-1);
    expect('V'.localeCompare('h')).toBeGreaterThan(0);
  });

  it('reports equality as 0', () => {
    expect(compareOrder('m', 'm')).toBe(0);
  });

  it('treats a prefix as smaller than its extension', () => {
    expect(compareOrder('a', 'aU')).toBe(-1);
    expect(compareOrder('aU', 'a')).toBe(1);
  });
});

import { describe, it, expect } from 'vitest';
import BigNumber from 'bignumber.js';
import { formatDay, formatDayRange, formatPrice, plural } from '$lib/text';

describe('plural', () => {
  it('uses the singular for one and the plural otherwise', () => {
    expect(plural(1, 'row')).toBe('1 row');
    expect(plural(0, 'row')).toBe('0 rows');
    expect(plural(3, 'entry', 'entries')).toBe('3 entries');
  });
});

describe('day and price formatting', () => {
  it('spells out a day and a range', () => {
    expect(formatDay('2024-01-05')).toBe('5 Jan 2024');
    expect(formatDayRange('2024-01-05', '2024-01-05')).toBe('5 Jan 2024');
    expect(formatDayRange('2024-01-05', '2025-12-31')).toBe('5 Jan 2024 → 31 Dec 2025');
  });

  it('formats prices by size', () => {
    expect(formatPrice(new BigNumber('39890.554'))).toBe('39,890.55');
    expect(formatPrice(new BigNumber('12.3'))).toBe('12.30');
    expect(formatPrice(new BigNumber('0.098123'))).toBe('0.09812');
  });
});

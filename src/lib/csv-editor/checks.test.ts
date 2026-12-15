import { describe, it, expect } from 'vitest';
import { checkDecimalSeparator } from '$lib/csv-editor/checks';

type Draft = { dec: '.' | ',' };
const withSeparator = (d: Draft, dec: '.' | ','): Draft => ({ ...d, dec });

describe('checkDecimalSeparator', () => {
  it('says what a decimal comma read with a decimal point becomes, with a fix', () => {
    const check = checkDecimalSeparator<Draft>(['0,1032'], '.', 'Prices', withSeparator);
    expect(check?.message).toBe('Prices like 0,1032 use a decimal comma. Read with a decimal point, 0,1032 becomes 1,032.00.');
    expect(check?.fix?.label).toBe('Use decimal comma');
    expect(check?.fix?.apply({ dec: '.' })).toEqual({ dec: ',' });
  });

  it('offers the reverse fix, and nothing when the values fit', () => {
    expect(checkDecimalSeparator<Draft>(['39890.55'], ',', 'Prices', withSeparator)?.fix?.label).toBe('Use decimal point');
    expect(checkDecimalSeparator<Draft>(['39890.55'], '.', 'Prices', withSeparator)).toBeUndefined();
  });
});

import { describe, it, expect } from 'vitest';
import { guessDelimiter } from '$lib/csv/delimiter';

describe('guessDelimiter', () => {
  it('picks the delimiter that splits lines into the most fields', () => {
    expect(guessDelimiter('Statement\nDate;Kind;Coin;Qty\n01.02.2022;Buy;BTC;1,5')).toBe(';');
    expect(guessDelimiter('a,b,c\n1,2,3')).toBe(',');
    expect(guessDelimiter('a\tb\tc\n1\t2,5\t3')).toBe('\t');
  });

  it('defaults to comma for single-column input', () => {
    expect(guessDelimiter('justone')).toBe(',');
  });
});

describe('guessDelimiter with decimal commas', () => {
  it('picks the semicolon in a two-column file whose prices use decimal commas', () => {
    expect(guessDelimiter('Date;Price\n03/04/2022;1,5\n05/06/2022;1,6')).toBe(';');
  });
});

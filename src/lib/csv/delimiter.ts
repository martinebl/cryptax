export type Delimiter = ',' | ';' | '\t';

const DELIMITER_CANDIDATES: readonly Delimiter[] = [',', ';', '\t'];

const SNIFF_LINES = 25;

/**
 * Picks the delimiter that yields the widest line among the first few (header rows are wide,
 * preambles narrow). On a tie, the one more lines are that wide with wins: in "Date;Price" /
 * "03/04/2022;1,5" only the semicolon splits the header too.
 */
export const guessDelimiter = (csv: string): Delimiter => {
  const lines = csv.split(/\r?\n/).slice(0, SNIFF_LINES).filter((l) => l !== '');
  const score = (d: string): [number, number] => {
    const widths = lines.map((l) => l.split(d).length);
    const widest = Math.max(0, ...widths);
    return [widest, widths.filter((w) => w === widest).length];
  };
  const better = (a: Delimiter, b: Delimiter) => {
    const [wa, na] = score(a);
    const [wb, nb] = score(b);
    return wa > wb || (wa === wb && na > nb);
  };
  return DELIMITER_CANDIDATES.reduce((best, d) => (better(d, best) ? d : best));
};

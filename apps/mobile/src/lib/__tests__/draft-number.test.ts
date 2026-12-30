import { parseDraftNumber } from '../draft-number';

describe('parseDraftNumber', () => {
  it('parses a number with a dot or a comma', () => {
    expect(parseDraftNumber('14')).toBe(14);
    expect(parseDraftNumber(' 14,5 ')).toBe(14.5);
    expect(parseDraftNumber('.5')).toBe(0.5);
    expect(parseDraftNumber('5.')).toBe(5);
  });

  it('rejects any other text', () => {
    for (const value of ['', '-1', '1e3', '0x10', '1.2.3', 'abc', '.']) {
      expect(parseDraftNumber(value)).toBeUndefined();
    }
  });
});

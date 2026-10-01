import { CITIES, provinceFrom } from './cities';

describe('provinceFrom', () => {
  it('has all 81 provinces', () => {
    expect(new Set(CITIES).size).toBe(81);
  });
  it('matches English/ASCII spellings and province suffixes', () => {
    expect(provinceFrom('Istanbul')).toBe('İstanbul');
    expect(provinceFrom('Malatya Province')).toBe('Malatya');
    expect(provinceFrom('Şanlıurfa İli')).toBe('Şanlıurfa');
    expect(provinceFrom('Igdir')).toBe('Iğdır');
  });
  it('skips districts and falls back to the next name', () => {
    expect(provinceFrom('Battalgazi', 'Malatya')).toBe('Malatya');
    expect(provinceFrom(null, 'Çankaya')).toBeUndefined();
  });
});

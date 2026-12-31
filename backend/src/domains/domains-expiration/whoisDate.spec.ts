import { findExpirationDate, parseWhoisDate } from './whoisDate';

describe('whoisDate', () => {
  describe('parseWhoisDate', () => {
    it.each([
      ['.com', '2028-09-14T04:00:00Z', '2028-09-14T04:00:00.000Z'],
      ['with milliseconds', '2028-09-14T04:00:00.0Z', '2028-09-14T04:00:00.000Z'],
      ['.pl', '2028.09.14 13:00:00', '2028-09-14T13:00:00.000Z'],
      ['.uk', '14-Sep-2028', '2028-09-14T00:00:00.000Z'],
      ['.cz', '14.09.2028', '2028-09-14T00:00:00.000Z'],
      ['.fi', '4.9.2028 10:15:55', '2028-09-04T10:15:55.000Z'],
      ['.br', '20280914', '2028-09-14T00:00:00.000Z'],
      ['.kr', '2028. 09. 14.', '2028-09-14T00:00:00.000Z'],
      ['.tr', '2028-Sep-14.', '2028-09-14T00:00:00.000Z'],
      ['.ua', '2028-09-14 02:00:00+02', '2028-09-14T00:00:00.000Z'],
      ['negative offset', '2028-09-14T00:00:00-05:30', '2028-09-14T05:30:00.000Z'],
      ['full month', '14 September 2028', '2028-09-14T00:00:00.000Z'],
      ['repeated value', '2028-09-14T04:00:00Z 2028-09-14T04:00:00Z', '2028-09-14T04:00:00.000Z'],
    ])('should parse date: %s', (_name, value, expected) => {
      expect(parseWhoisDate(value)?.toISOString()).toEqual(expected);
    });

    it.each(['', 'not defined', '31.02.2028', '2028-13-01'])('should reject "%s"', (value) => {
      expect(parseWhoisDate(value)).toBeNull();
    });
  });

  describe('findExpirationDate', () => {
    it.each([
      'registryExpiryDate',
      'registrarRegistrationExpirationDate',
      'expiryDate',
      'expireDate',
      'expires',
      'expires............',
      'expiresOn..............',
      'paidTill',
      'paid-till',
      'validUntil',
      'renewalDate',
    ])('should find the date in %s', (key) => {
      expect(findExpirationDate({ [key]: '2028-09-14' })).toEqual(new Date('2028-09-14'));
    });

    it('should skip values that are not dates', () => {
      expect(findExpirationDate({ expiryDate: 'N/A', expires: '2028-09-14' })).toEqual(new Date('2028-09-14'));
      expect(findExpirationDate({ created: '2028-09-14' })).toBeNull();
    });
  });
});

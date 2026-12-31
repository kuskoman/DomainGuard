import * as dns from 'dns';
import { isPublicAddress, NOT_PUBLIC_ADDRESS_CODE, publicLookup } from './publicLookup';

jest.mock('dns', () => ({ ...jest.requireActual('dns'), lookup: jest.fn() }));

describe('publicLookup', () => {
  it.each(['8.8.8.8', '172.32.0.1', '2001:4860:4860::8888', '2a00:1450::1'])('should allow %s', (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it.each([
    '0.0.0.0',
    '10.1.2.3',
    '100.64.0.1',
    '127.0.0.1',
    '169.254.169.254',
    '172.16.0.1',
    '192.168.1.1',
    '224.0.0.1',
    '255.255.255.255',
    '::',
    '::1',
    '::ffff:10.0.0.1',
    '::ffff:7f00:1',
    '64:ff9b::a00:1',
    '2002:a00:1::',
    'fc00::1',
    'fe80::1',
    'fe80::1%eth0',
    'example.com',
  ])('should block %s', (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  const lookup = (addresses: string[], options: dns.LookupOptions) => {
    (dns.lookup as unknown as jest.Mock).mockImplementationOnce((_hostname, _options, callback) =>
      callback(
        null,
        addresses.map((address) => ({ address, family: address.includes(':') ? 6 : 4 })),
      ),
    );
    return new Promise((resolve, reject) =>
      publicLookup('example.com', options, (error, ...result) => (error ? reject(error) : resolve(result))),
    );
  };

  it('should return only public addresses', async () => {
    const addresses = ['10.0.0.1', '8.8.8.8', '::1'];
    await expect(lookup(addresses, {})).resolves.toEqual(['8.8.8.8', 4]);
    await expect(lookup(addresses, { all: true })).resolves.toEqual([[{ address: '8.8.8.8', family: 4 }]]);
  });

  it('should return an error when there are no public addresses', async () => {
    await expect(lookup(['10.0.0.1'], { all: true })).rejects.toMatchObject({ code: NOT_PUBLIC_ADDRESS_CODE });
  });
});

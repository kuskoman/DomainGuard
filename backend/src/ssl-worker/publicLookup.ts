import { lookup, LookupAddress, LookupOptions } from 'dns';
import { BlockList, isIP, isIPv4 } from 'net';

export const NOT_PUBLIC_ADDRESS_CODE = 'ENOTPUBLIC';

/** https://www.iana.org/assignments/iana-ipv4-special-registry */
const NOT_PUBLIC_IPV4: [string, number][] = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
];

/** Parts of the public range that are reserved, or contain an IPv4 address that could be private */
const NOT_PUBLIC_IPV6: [string, number][] = [
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['3fff::', 20],
];

const notPublicAddresses = new BlockList();
NOT_PUBLIC_IPV4.forEach(([network, prefix]) => notPublicAddresses.addSubnet(network, prefix, 'ipv4'));
NOT_PUBLIC_IPV6.forEach(([network, prefix]) => notPublicAddresses.addSubnet(network, prefix, 'ipv6'));

/** All public IPv6 addresses are in this range, others are local or contain an IPv4 address */
const publicIpv6Addresses = new BlockList();
publicIpv6Addresses.addSubnet('2000::', 3, 'ipv6');

export const isPublicAddress = (address: string): boolean => {
  if (!isIP(address)) return false;
  if (isIPv4(address)) return !notPublicAddresses.check(address, 'ipv4');
  return publicIpv6Addresses.check(address, 'ipv6') && !notPublicAddresses.check(address, 'ipv6');
};

export const createNotPublicAddressError = (hostname: string) =>
  Object.assign(new Error(`${hostname} does not have a public address`), { code: NOT_PUBLIC_ADDRESS_CODE });

type LookupCallback = (error: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void;

/**
 * Replaces dns.lookup in sockets. The socket connects exactly to the returned address, so unlike checking the address
 * before connecting, it cannot be bypassed by changing DNS records in the meantime.
 */
export const publicLookup = (hostname: string, options: LookupOptions, callback: LookupCallback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, []);

    const publicAddresses = addresses.filter(({ address }) => isPublicAddress(address));
    if (publicAddresses.length === 0) return callback(createNotPublicAddressError(hostname), []);
    if (options.all) return callback(null, publicAddresses);

    const [{ address, family }] = publicAddresses;
    callback(null, address, family);
  });
};

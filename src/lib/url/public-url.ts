import { isIP, BlockList } from 'node:net';
import { AppError } from '../errors';

const blocked = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked.addSubnet(net, bits, 'ipv4');
const globalV6 = new BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');
const specialV6 = new BlockList();
for (const [net, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as const) specialV6.addSubnet(net, bits, 'ipv6');

/** IPv6 is allow-listed: only ordinary global unicast passes (mapped, NAT64, 6to4 etc. do not). */
export function isPublicIp(ip: string) {
  const v = isIP(ip);
  if (v === 4) return !blocked.check(ip, 'ipv4');
  if (v === 6) return globalV6.check(ip, 'ipv6') && !specialV6.check(ip, 'ipv6');
  return false;
}

const MSG = 'Enter a public http(s) address, e.g. https://example.com';

export function parsePublicUrl(input: string): URL {
  const raw = input.trim();
  if (!raw || raw.length > 2048) throw new AppError(MSG);
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new AppError(MSG);
  }
  const host = u.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
  const bad =
    !/^https?:$/.test(u.protocol) || u.username || u.password ||
    (isIP(host) ? !isPublicIp(host) : !host.includes('.') || /(^|\.)(localhost|local|internal|intranet|lan|home\.arpa)$/.test(host));
  if (bad) throw new AppError(MSG);
  return u;
}

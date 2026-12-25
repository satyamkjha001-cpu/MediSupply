import { isIPv4, isIPv6 } from 'node:net';

// One IPv6 customer usually controls a whole /64, so count that as one client.
export const normalizeIp = (address) => {
    const ip = String(address ?? '').replace(/^::ffff:(?=\d+\.)/i, '').split('%')[0];

    if (isIPv4(ip)) return ip;
    if (!isIPv6(ip)) return null;

    const [head, tail] = ip.split('::');
    const left = head ? head.split(':') : [];
    const right = tail ? tail.split(':') : [];
    const zeros = tail === undefined ? 0 : 8 - left.length - right.length;
    const groups = [...left, ...Array(Math.max(zeros, 0)).fill('0'), ...right];

    return `${groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(':')}::/64`;
};

// Returns null when the visitor's address is unknown: a trusted proxy made the
// request without saying for whom. Limiting that address would limit everyone.
export const getClientIp = (req) => {
    const isTrustedProxy = req.app.get('trust proxy fn');

    return isTrustedProxy(req.ip, 0) ? null : normalizeIp(req.ip);
};

import { env } from './env';

/** The few key-value operations the app needs. Values are strings. */
export interface Store {
  get(key: string): Promise<string | null>;
  mget(keys: string[]): Promise<(string | null)[]>;
  /** Returns false when `nx` is set and the key already exists. */
  set(key: string, value: string, opts?: { ttl?: number; nx?: boolean }): Promise<boolean>;
  /** Writes only if the stored value is still `old`, so concurrent edits are never lost. */
  swap(key: string, old: string, next: string): Promise<boolean>;
  del(...keys: string[]): Promise<void>;
  sadd(key: string, member: string): Promise<void>;
  srem(key: string, member: string): Promise<void>;
  smembers(key: string): Promise<string[]>;
  incr(key: string, ttl: number): Promise<number>;
}

const SWAP = "if redis.call('GET',KEYS[1])==ARGV[1] then redis.call('SET',KEYS[1],ARGV[2]) return 1 end return 0";
const INCR = "local n=redis.call('INCR',KEYS[1]) if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end return n";

/** Upstash Redis over plain HTTPS: no connection pool, which suits serverless functions. */
export function redisStore(url: string, token: string): Store {
  async function run<T>(...command: (string | number)[]): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        const r = await fetch(url, {
          method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(command), cache: 'no-store', signal: AbortSignal.timeout(10_000),
        });
        const body = (await r.json()) as { result?: T; error?: string };
        if (body.error || !r.ok) throw new Error(`Redis: ${body.error ?? r.status}`);
        return body.result as T;
      } catch (e) {
        // Only reads are repeated: a write may have been applied before the connection dropped.
        if (attempt || !/^(GET|MGET|SMEMBERS)$/.test(String(command[0]))) throw e;
      }
    }
  }
  return {
    get: (k) => run('GET', k),
    mget: async (ks) => (ks.length ? run('MGET', ...ks) : []),
    set: async (k, v, o = {}) => (await run('SET', k, v, ...(o.ttl ? ['EX', o.ttl] : []), ...(o.nx ? ['NX'] : []))) === 'OK',
    swap: async (k, old, next) => (await run('EVAL', SWAP, 1, k, old, next)) === 1,
    del: async (...ks) => void (ks.length && (await run('DEL', ...ks))),
    sadd: async (k, m) => void (await run('SADD', k, m)),
    srem: async (k, m) => void (await run('SREM', k, m)),
    smembers: (k) => run('SMEMBERS', k),
    incr: (k, ttl) => run('EVAL', INCR, 1, k, ttl),
  };
}

/** For local development and tests. Everything is gone when the process ends. */
export function memoryStore(): Store {
  const data = new Map<string, { v: string; until: number }>();
  const sets = new Map<string, Set<string>>();
  const read = (k: string) => {
    const e = data.get(k);
    if (e && e.until < Date.now()) data.delete(k);
    return data.get(k)?.v ?? null;
  };
  const until = (ttl?: number) => (ttl ? Date.now() + ttl * 1000 : Infinity);
  return {
    get: async (k) => read(k),
    mget: async (ks) => ks.map(read),
    async set(k, v, o = {}) {
      if (o.nx && read(k) !== null) return false;
      data.set(k, { v, until: until(o.ttl) });
      return true;
    },
    async swap(k, old, next) {
      if (read(k) !== old) return false;
      data.set(k, { v: next, until: Infinity });
      return true;
    },
    async del(...ks) { for (const k of ks) { data.delete(k); sets.delete(k); } },
    async sadd(k, m) { sets.set(k, (sets.get(k) ?? new Set()).add(m)); },
    async srem(k, m) { sets.get(k)?.delete(m); },
    smembers: async (k) => [...(sets.get(k) ?? [])],
    async incr(k, ttl) {
      const n = Number(read(k) ?? 0) + 1;
      data.set(k, { v: String(n), until: n === 1 ? until(ttl) : data.get(k)!.until });
      return n;
    },
  };
}

const shared = globalThis as unknown as { pwStore?: Store };
export function store(): Store {
  const { redis } = env();
  return (shared.pwStore ??= redis ? redisStore(redis.url, redis.token) : memoryStore());
}
/** True on a deployment that has no Redis yet: data would disappear at random. The UI shows a notice. */
export const isTemporary = () => !!process.env.VERCEL && !env().redis;

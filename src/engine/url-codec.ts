import type { ParameterSpec } from './schema';

function toBase64Url(str: string): string {
  if (typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return Buffer.from(str, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function canonicalizeParams<TParams extends Record<string, number>>(
  params: TParams,
  specs: Array<ParameterSpec<TParams>>,
): TParams {
  const out: Record<string, number> = {};
  for (const spec of specs) {
    const raw = params[spec.id];
    const value = typeof raw === 'number' && Number.isFinite(raw) ? raw : spec.defaultValue;
    const clamped = Math.min(spec.max, Math.max(spec.min, value));
    // Round deterministically to avoid floating-point noise in URLs & hashes
    out[spec.id] = Number(clamped.toFixed(6));
  }
  // Apply dynamic bounds in a second pass
  const typed = out as TParams;
  for (const spec of specs) {
    if (spec.dynamicBounds) {
      const bounds = spec.dynamicBounds(typed);
      let v = typed[spec.id] as number;
      if (bounds.min !== undefined) v = Math.max(bounds.min, v);
      if (bounds.max !== undefined) v = Math.min(bounds.max, v);
      out[spec.id] = Number(v.toFixed(6));
    }
  }
  return out as TParams;
}

export function encodeParams<TParams extends Record<string, number>>(
  params: TParams,
  schemaVersion: number,
  specs: Array<ParameterSpec<TParams>>,
): string {
  const canonical = canonicalizeParams(params, specs);
  const payload = { v: schemaVersion, p: canonical };
  return toBase64Url(JSON.stringify(payload));
}

export function decodeParams<TParams extends Record<string, number>>(
  encoded: string | null | undefined,
  schemaVersion: number,
  specs: Array<ParameterSpec<TParams>>,
): TParams {
  const defaults: Record<string, number> = {};
  for (const spec of specs) {
    defaults[spec.id] = spec.defaultValue;
  }

  if (!encoded || encoded.length > 2048) {
    return defaults as TParams;
  }

  try {
    const parsed = JSON.parse(fromBase64Url(encoded)) as {
      v?: unknown;
      p?: Record<string, unknown>;
    };
    if (!parsed || typeof parsed !== 'object' || !parsed.p || typeof parsed.p !== 'object') {
      return defaults as TParams;
    }
    if (parsed.v !== undefined && Number(parsed.v) !== schemaVersion) {
      // Allow forward merge of known keys while keeping defaults for new ones
    }

    const merged: Record<string, number> = { ...defaults };
    for (const spec of specs) {
      const candidate = parsed.p[spec.id];
      if (typeof candidate === 'number' && Number.isFinite(candidate)) {
        merged[spec.id] = candidate;
      }
    }
    return canonicalizeParams(merged as TParams, specs);
  } catch {
    return defaults as TParams;
  }
}

export function buildCanonicalHashInput(
  visualizerId: string,
  schemaVersion: number,
  params: Record<string, number>,
): string {
  const sortedKeys = Object.keys(params).sort();
  const ordered: Record<string, number> = {};
  for (const key of sortedKeys) {
    const v = params[key];
    ordered[key] = typeof v === 'number' && Number.isFinite(v) ? Number(v.toFixed(6)) : 0;
  }
  return JSON.stringify({
    visualizerId,
    schemaVersion,
    params: ordered,
  });
}

function fnv1aFallback(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(36).padStart(6, '0')}${(h2 >>> 0).toString(36).padStart(6, '0')}`.slice(0, 12);
}

/** Deterministic 12-char URL-safe SHA-256 prefix. */
export async function computeShareHash(
  visualizerId: string,
  schemaVersion: number,
  params: Record<string, number>,
): Promise<string> {
  const input = buildCanonicalHashInput(visualizerId, schemaVersion, params);
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const data = new TextEncoder().encode(input);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    const bytes = new Uint8Array(digest);
    let binary = '';
    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }
    const b64 =
      typeof btoa === 'function'
        ? btoa(binary)
        : Buffer.from(bytes).toString('base64');
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 12);
  }
  return fnv1aFallback(input);
}

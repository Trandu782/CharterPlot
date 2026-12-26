import { NextResponse, type NextRequest } from 'next/server';
import { getVisualizerById } from '@/curriculum/registry';
import { computeShareHash } from '@/engine/url-codec';
import { isR2Configured } from '@/lib/r2/client';
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from '@/lib/supabase/server';
import { storagePort } from '@/ports/storage.port';

const MAX_PNG_BYTES = 1_500_000;

// Lightweight per-IP rate limit (per runtime instance)
const rateWindow = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateWindow.get(ip);
  if (!entry || entry.resetAt < now) {
    rateWindow.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 15) return false;
  entry.count += 1;
  return true;
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { ok: false, message: 'Too many export requests. Try again shortly.' },
      { status: 429 },
    );
  }

  let body: {
    visualizerId?: string;
    schemaVersion?: number;
    params?: Record<string, number>;
    pngBase64?: string;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 });
  }

  const entry = body.visualizerId ? getVisualizerById(body.visualizerId) : undefined;
  if (!entry || !body.params || typeof body.params !== 'object') {
    return NextResponse.json(
      { ok: false, message: 'Unknown visualizer or missing parameters.' },
      { status: 400 },
    );
  }

  const adminSupabase = createAdminSupabaseClient();
  if (!adminSupabase || !isR2Configured()) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        message: 'Supabase and Cloudflare R2 environment variables are not configured.',
      },
      { status: 503 },
    );
  }

  const schemaVersion = Number(body.schemaVersion ?? entry.definition.schemaVersion);
  const shareHash = await computeShareHash(
    entry.definition.id,
    schemaVersion,
    body.params,
  );
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin).replace(/\/$/, '');

  // Deduplication check against Supabase shared_snapshots
  const { data: existing } = await adminSupabase
    .from('shared_snapshots')
    .select('share_hash, r2_png_key')
    .eq('share_hash', shareHash)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({
      ok: true,
      deduplicated: true,
      shareHash,
      shareUrl: `${siteUrl}/share/${shareHash}`,
      imageUrl: storagePort.getPublicUrl(String(existing.r2_png_key)),
    });
  }

  if (!body.pngBase64 || typeof body.pngBase64 !== 'string') {
    return NextResponse.json({ ok: false, message: 'Missing PNG payload.' }, { status: 400 });
  }

  const buffer = Buffer.from(body.pngBase64, 'base64');
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_PNG_BYTES) {
    return NextResponse.json(
      { ok: false, message: 'PNG payload exceeds 1.5 MB limit or is empty.' },
      { status: 400 },
    );
  }

  // Upload to Cloudflare R2 (zero-egress CDN)
  const r2Key = `exports/${entry.definition.id}/${shareHash}.png`;
  const stored = await storagePort.putAsset(r2Key, buffer, 'image/png');

  // Optional creator attribution via verified session
  let createdBy: string | null = null;
  const userClient = await createServerSupabaseClient();
  if (userClient) {
    const { data: userRes } = await userClient.auth.getUser();
    createdBy = userRes.user?.id ?? null;
  }

  const { error: insertError } = await adminSupabase.from('shared_snapshots').insert({
    share_hash: shareHash,
    visualizer_id: entry.definition.id,
    schema_version: schemaVersion,
    params_json: body.params,
    r2_png_key: stored.key,
    created_by: createdBy,
  });

  if (insertError) {
    return NextResponse.json(
      { ok: false, message: 'Failed to record snapshot metadata.' },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    deduplicated: false,
    shareHash,
    shareUrl: `${siteUrl}/share/${shareHash}`,
    imageUrl: stored.url,
  });
}

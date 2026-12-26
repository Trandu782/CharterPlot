import { NextResponse, type NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  let body: { email?: string; interestedIn?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 });
  }

  const email = (body.email ?? '').trim().toLowerCase();
  const interestedIn = body.interestedIn;

  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ ok: false, message: 'Enter a valid email address.' }, { status: 400 });
  }
  if (interestedIn !== 'level-2' && interestedIn !== 'level-3' && interestedIn !== 'pro') {
    return NextResponse.json({ ok: false, message: 'Invalid waitlist target.' }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({
      ok: true,
      mode: 'local',
      message: 'Waitlist recorded locally. Connect Supabase to persist leads.',
    });
  }

  const { error } = await supabase
    .from('waitlist_leads')
    .insert({ email, interested_in: interestedIn });

  // Ignore unique violation (already subscribed) gracefully
  if (error && error.code !== '23505') {
    return NextResponse.json(
      { ok: false, message: 'Unable to save your email right now.' },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    mode: 'cloud',
    message: 'Added to the release notification list.',
  });
}

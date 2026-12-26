import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export interface AuthUser {
  id: string;
  email: string | null;
  displayName: string | null;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
}

export interface AuthPort {
  isConfigured(): boolean;
  getCurrentUser(): Promise<AuthUser | null>;
  signInWithMagicLink(email: string, redirectTo?: string): Promise<AuthActionResult>;
  signInWithGoogle(redirectTo?: string): Promise<AuthActionResult>;
  signOut(): Promise<AuthActionResult>;
}

export class SupabaseAuthAdapter implements AuthPort {
  isConfigured(): boolean {
    return isSupabaseConfigured();
  }

  async getCurrentUser(): Promise<AuthUser | null> {
    const client = createBrowserSupabaseClient();
    if (!client) return null;
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) return null;
    const meta = data.user.user_metadata as Record<string, unknown> | undefined;
    const displayName =
      typeof meta?.full_name === 'string'
        ? meta.full_name
        : typeof meta?.name === 'string'
          ? meta.name
          : null;
    return {
      id: data.user.id,
      email: data.user.email ?? null,
      displayName,
    };
  }

  async signInWithMagicLink(email: string, redirectTo?: string): Promise<AuthActionResult> {
    const client = createBrowserSupabaseClient();
    if (!client) {
      return { ok: false, error: 'Account sign-in is not configured in this environment.' };
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const nextPath = redirectTo && redirectTo.startsWith('/') ? redirectTo : '/library';
    const { error } = await client.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  }

  async signInWithGoogle(redirectTo?: string): Promise<AuthActionResult> {
    const client = createBrowserSupabaseClient();
    if (!client) {
      return { ok: false, error: 'Account sign-in is not configured in this environment.' };
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const nextPath = redirectTo && redirectTo.startsWith('/') ? redirectTo : '/library';
    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  }

  async signOut(): Promise<AuthActionResult> {
    const client = createBrowserSupabaseClient();
    if (!client) return { ok: true };
    const { error } = await client.auth.signOut();
    return error ? { ok: false, error: error.message } : { ok: true };
  }
}

export const authPort: AuthPort = new SupabaseAuthAdapter();

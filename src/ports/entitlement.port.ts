import type { AccessTier } from '@/engine/schema';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

export type SubscriptionPlan = 'free' | 'candidate_pro' | 'charter_all_levels';

export interface EntitlementSnapshot {
  plan: SubscriptionPlan;
  status: 'active' | 'trialing' | 'past_due' | 'canceled';
}

export interface EntitlementPort {
  getEntitlement(): Promise<EntitlementSnapshot>;
  canAccess(requiredTier: AccessTier, snapshot?: EntitlementSnapshot): boolean;
}

const DEFAULT_FREE: EntitlementSnapshot = {
  plan: 'free',
  status: 'active',
};

export class SupabaseEntitlementAdapter implements EntitlementPort {
  async getEntitlement(): Promise<EntitlementSnapshot> {
    const client = createBrowserSupabaseClient();
    if (!client) return DEFAULT_FREE;

    const { data: userData } = await client.auth.getUser();
    if (!userData.user) return DEFAULT_FREE;

    const { data, error } = await client
      .from('entitlements')
      .select('plan, status')
      .eq('user_id', userData.user.id)
      .maybeSingle();

    if (error || !data) return DEFAULT_FREE;

    const plan: SubscriptionPlan =
      data.plan === 'candidate_pro' || data.plan === 'charter_all_levels'
        ? data.plan
        : 'free';
    const status =
      data.status === 'trialing' ||
      data.status === 'past_due' ||
      data.status === 'canceled'
        ? data.status
        : 'active';

    return { plan, status };
  }

  canAccess(requiredTier: AccessTier, snapshot: EntitlementSnapshot = DEFAULT_FREE): boolean {
    if (requiredTier === 'free') return true;
    return (
      (snapshot.plan === 'candidate_pro' || snapshot.plan === 'charter_all_levels') &&
      (snapshot.status === 'active' || snapshot.status === 'trialing')
    );
  }
}

export const entitlementPort: EntitlementPort = new SupabaseEntitlementAdapter();

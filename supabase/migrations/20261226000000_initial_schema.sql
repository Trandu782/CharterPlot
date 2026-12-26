-- CharterPlot — Initial Production-Hardened Schema
-- 6 tables with RLS enabled on every public table, initPlan-cached auth.uid(),
-- explicit TO role clauses, and server-managed entitlements.

-- Shared updated_at trigger function (SECURITY INVOKER, locked search_path)
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. User profiles (1:1 with auth.users)
CREATE TABLE public.profiles (
  id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name    TEXT,
  target_level    TEXT NOT NULL DEFAULT 'level-1'
                    CHECK (target_level IN ('level-1', 'level-2', 'level-3')),
  exam_window     TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 2. Entitlements (server-managed; ready for v2 Stripe monetization & L2/L3 Pro gating)
CREATE TABLE public.entitlements (
  user_id                 UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  plan                    TEXT NOT NULL DEFAULT 'free'
                            CHECK (plan IN ('free', 'candidate_pro', 'charter_all_levels')),
  status                  TEXT NOT NULL DEFAULT 'active'
                            CHECK (status IN ('active', 'trialing', 'past_due', 'canceled')),
  stripe_customer_id      TEXT UNIQUE,
  stripe_subscription_id  TEXT UNIQUE,
  current_period_end      TIMESTAMPTZ,
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_entitlements_updated_at
  BEFORE UPDATE ON public.entitlements
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 3. Public content-addressed share index (links /share/[hash] -> Cloudflare R2 binary asset)
CREATE TABLE public.shared_snapshots (
  share_hash      TEXT PRIMARY KEY,
  visualizer_id   TEXT NOT NULL,
  schema_version  SMALLINT NOT NULL DEFAULT 1,
  params_json     JSONB NOT NULL,
  r2_png_key      TEXT NOT NULL,
  r2_svg_key      TEXT,
  created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_shared_snapshots_visualizer ON public.shared_snapshots (visualizer_id);
CREATE INDEX idx_shared_snapshots_created_by ON public.shared_snapshots (created_by) WHERE created_by IS NOT NULL;

-- 4. User-saved custom scenarios & bookmarks
CREATE TABLE public.saved_scenarios (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  visualizer_id   TEXT NOT NULL,
  schema_version  SMALLINT NOT NULL DEFAULT 1,
  title           TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  notes           TEXT CHECK (notes IS NULL OR char_length(notes) <= 1000),
  params_json     JSONB NOT NULL,
  share_hash      TEXT REFERENCES public.shared_snapshots(share_hash) ON DELETE SET NULL,
  is_public       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_saved_scenarios_user_viz ON public.saved_scenarios (user_id, visualizer_id, created_at DESC);
CREATE INDEX idx_saved_scenarios_share_hash ON public.saved_scenarios (share_hash) WHERE share_hash IS NOT NULL;

CREATE TRIGGER set_saved_scenarios_updated_at
  BEFORE UPDATE ON public.saved_scenarios
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 5. Per-module CFA study progress tracking
CREATE TABLE public.study_progress (
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module_key      TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'explored'
                    CHECK (status IN ('explored', 'confident')),
  last_visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, module_key)
);

-- 6. Level II / Level III & Pro waitlist capture (public insert-only)
CREATE TABLE public.waitlist_leads (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email           TEXT NOT NULL UNIQUE,
  interested_in   TEXT NOT NULL CHECK (interested_in IN ('level-2', 'level-3', 'pro')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.profiles         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entitlements     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_scenarios  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_progress   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waitlist_leads   ENABLE ROW LEVEL SECURITY;

-- profiles: owner read/insert/update
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- entitlements: owner read-only (writes strictly via server service-role webhook)
CREATE POLICY "entitlements_select_own" ON public.entitlements FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- shared_snapshots: public read for /share/[hash]; writes strictly via /api/export (server-validated R2 + DB write)
CREATE POLICY "shared_snapshots_public_read" ON public.shared_snapshots FOR SELECT TO anon, authenticated
  USING (TRUE);

-- saved_scenarios: owner full CRUD + public read when is_public = true
CREATE POLICY "saved_scenarios_select" ON public.saved_scenarios FOR SELECT TO anon, authenticated
  USING (is_public = TRUE OR (SELECT auth.uid()) = user_id);
CREATE POLICY "saved_scenarios_insert_own" ON public.saved_scenarios FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "saved_scenarios_update_own" ON public.saved_scenarios FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "saved_scenarios_delete_own" ON public.saved_scenarios FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- study_progress: owner full CRUD
CREATE POLICY "study_progress_select_own" ON public.study_progress FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "study_progress_insert_own" ON public.study_progress FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "study_progress_update_own" ON public.study_progress FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "study_progress_delete_own" ON public.study_progress FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- waitlist_leads: anon/authenticated insert-only (no public SELECT to protect emails)
CREATE POLICY "waitlist_insert_only" ON public.waitlist_leads FOR INSERT TO anon, authenticated
  WITH CHECK (TRUE);

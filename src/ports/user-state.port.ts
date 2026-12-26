import { createBrowserSupabaseClient } from '@/lib/supabase/client';

export type StudyStatus = 'explored' | 'confident';

export interface SavedScenarioRecord {
  id: string;
  visualizerId: string;
  schemaVersion: number;
  title: string;
  notes: string | null;
  params: Record<string, number>;
  shareHash: string | null;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  source: 'cloud' | 'local';
}

export interface ModuleProgressRecord {
  moduleKey: string;
  status: StudyStatus;
  lastVisitedAt: string;
  source: 'cloud' | 'local';
}

export interface SaveScenarioInput {
  visualizerId: string;
  schemaVersion: number;
  title: string;
  notes?: string | null;
  params: Record<string, number>;
  shareHash?: string | null;
  isPublic?: boolean;
}

export interface UserStatePort {
  listScenarios(visualizerId?: string): Promise<SavedScenarioRecord[]>;
  saveScenario(input: SaveScenarioInput): Promise<SavedScenarioRecord>;
  deleteScenario(id: string): Promise<void>;
  listProgress(): Promise<ModuleProgressRecord[]>;
  setModuleProgress(moduleKey: string, status: StudyStatus): Promise<ModuleProgressRecord>;
}

const SCENARIOS_KEY = 'cfa-viz:scenarios:v1';
const PROGRESS_KEY = 'cfa-viz:progress:v1';

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

function generateLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export class UserStateAdapter implements UserStatePort {
  private async getSignedInUserId(): Promise<string | null> {
    const client = createBrowserSupabaseClient();
    if (!client) return null;
    const { data } = await client.auth.getUser();
    return data.user?.id ?? null;
  }

  async listScenarios(visualizerId?: string): Promise<SavedScenarioRecord[]> {
    const client = createBrowserSupabaseClient();
    const userId = await this.getSignedInUserId();

    if (client && userId) {
      let query = client
        .from('saved_scenarios')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (visualizerId) {
        query = query.eq('visualizer_id', visualizerId);
      }

      const { data, error } = await query;
      if (!error && data) {
        return data.map((row) => ({
          id: String(row.id),
          visualizerId: String(row.visualizer_id),
          schemaVersion: Number(row.schema_version ?? 1),
          title: String(row.title),
          notes: typeof row.notes === 'string' ? row.notes : null,
          params: (row.params_json ?? {}) as Record<string, number>,
          shareHash: typeof row.share_hash === 'string' ? row.share_hash : null,
          isPublic: Boolean(row.is_public),
          createdAt: String(row.created_at),
          updatedAt: String(row.updated_at),
          source: 'cloud',
        }));
      }
    }

    const all = readLocalJson<SavedScenarioRecord[]>(SCENARIOS_KEY, []);
    const filtered = visualizerId
      ? all.filter((item) => item.visualizerId === visualizerId)
      : all;
    return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveScenario(input: SaveScenarioInput): Promise<SavedScenarioRecord> {
    const client = createBrowserSupabaseClient();
    const userId = await this.getSignedInUserId();
    const now = new Date().toISOString();

    if (client && userId) {
      const { data, error } = await client
        .from('saved_scenarios')
        .insert({
          user_id: userId,
          visualizer_id: input.visualizerId,
          schema_version: input.schemaVersion,
          title: input.title.trim().slice(0, 120),
          notes: input.notes?.trim().slice(0, 1000) || null,
          params_json: input.params,
          share_hash: input.shareHash ?? null,
          is_public: input.isPublic ?? false,
        })
        .select('*')
        .single();

      if (!error && data) {
        return {
          id: String(data.id),
          visualizerId: String(data.visualizer_id),
          schemaVersion: Number(data.schema_version ?? 1),
          title: String(data.title),
          notes: typeof data.notes === 'string' ? data.notes : null,
          params: (data.params_json ?? {}) as Record<string, number>,
          shareHash: typeof data.share_hash === 'string' ? data.share_hash : null,
          isPublic: Boolean(data.is_public),
          createdAt: String(data.created_at),
          updatedAt: String(data.updated_at),
          source: 'cloud',
        };
      }
    }

    const record: SavedScenarioRecord = {
      id: generateLocalId(),
      visualizerId: input.visualizerId,
      schemaVersion: input.schemaVersion,
      title: input.title.trim().slice(0, 120),
      notes: input.notes?.trim().slice(0, 1000) || null,
      params: input.params,
      shareHash: input.shareHash ?? null,
      isPublic: input.isPublic ?? false,
      createdAt: now,
      updatedAt: now,
      source: 'local',
    };

    const existing = readLocalJson<SavedScenarioRecord[]>(SCENARIOS_KEY, []);
    writeLocalJson(SCENARIOS_KEY, [record, ...existing]);
    return record;
  }

  async deleteScenario(id: string): Promise<void> {
    const client = createBrowserSupabaseClient();
    const userId = await this.getSignedInUserId();

    if (client && userId) {
      const { error } = await client
        .from('saved_scenarios')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);
      if (!error) return;
    }

    const existing = readLocalJson<SavedScenarioRecord[]>(SCENARIOS_KEY, []);
    writeLocalJson(
      SCENARIOS_KEY,
      existing.filter((item) => item.id !== id),
    );
  }

  async listProgress(): Promise<ModuleProgressRecord[]> {
    const client = createBrowserSupabaseClient();
    const userId = await this.getSignedInUserId();

    if (client && userId) {
      const { data, error } = await client
        .from('study_progress')
        .select('*')
        .eq('user_id', userId);

      if (!error && data) {
        return data.map((row) => ({
          moduleKey: String(row.module_key),
          status: row.status === 'confident' ? 'confident' : 'explored',
          lastVisitedAt: String(row.last_visited_at),
          source: 'cloud',
        }));
      }
    }

    return readLocalJson<ModuleProgressRecord[]>(PROGRESS_KEY, []);
  }

  async setModuleProgress(
    moduleKey: string,
    status: StudyStatus,
  ): Promise<ModuleProgressRecord> {
    const client = createBrowserSupabaseClient();
    const userId = await this.getSignedInUserId();
    const now = new Date().toISOString();

    if (client && userId) {
      const { data, error } = await client
        .from('study_progress')
        .upsert(
          {
            user_id: userId,
            module_key: moduleKey,
            status,
            last_visited_at: now,
          },
          { onConflict: 'user_id,module_key' },
        )
        .select('*')
        .single();

      if (!error && data) {
        return {
          moduleKey: String(data.module_key),
          status: data.status === 'confident' ? 'confident' : 'explored',
          lastVisitedAt: String(data.last_visited_at),
          source: 'cloud',
        };
      }
    }

    const existing = readLocalJson<ModuleProgressRecord[]>(PROGRESS_KEY, []);
    const nextRecord: ModuleProgressRecord = {
      moduleKey,
      status,
      lastVisitedAt: now,
      source: 'local',
    };
    const filtered = existing.filter((item) => item.moduleKey !== moduleKey);
    writeLocalJson(PROGRESS_KEY, [nextRecord, ...filtered]);
    return nextRecord;
  }
}

export const userStatePort: UserStatePort = new UserStateAdapter();

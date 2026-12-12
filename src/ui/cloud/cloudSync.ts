import type { User } from '@supabase/supabase-js';
import {
  isDefaultProfile,
  loadProfile,
  normalizeProfile,
  profilesEqual,
  saveProfile,
  setProfileSyncListener,
  type PlayerProfile,
} from '@ui/profile/profile.ts';
import { getSupabaseClient, isCloudConfigured } from './supabaseClient.ts';

const TABLE = 'player_profiles';
const UPLOAD_DEBOUNCE_MS = 600;

export type CloudSyncStatus = 'unconfigured' | 'signed-out' | 'syncing' | 'synced' | 'conflict' | 'error';

export interface CloudAccount {
  readonly id: string;
  readonly email: string;
  readonly name: string;
}

export interface SaveConflict {
  readonly local: PlayerProfile;
  readonly cloud: PlayerProfile;
  readonly cloudUpdatedAt: string | null;
}

export interface CloudSyncState {
  readonly configured: boolean;
  readonly status: CloudSyncStatus;
  readonly account: CloudAccount | null;
  readonly lastSyncedAt: string | null;
  readonly conflict: SaveConflict | null;
  readonly error: string | null;
}

type StateListener = (state: CloudSyncState) => void;
type ProfileAppliedListener = (source: 'cloud' | 'local', profile: PlayerProfile) => void;

interface ProfileRow {
  readonly user_id: string;
  readonly profile: unknown;
  readonly updated_at: string | null;
}

let state: CloudSyncState = {
  configured: isCloudConfigured(),
  status: isCloudConfigured() ? 'signed-out' : 'unconfigured',
  account: null,
  lastSyncedAt: null,
  conflict: null,
  error: null,
};

let initialized = false;
let syncedUserId: string | null = null;
let uploadTimer: ReturnType<typeof setTimeout> | null = null;
let pendingUpload: PlayerProfile | null = null;

const stateListeners = new Set<StateListener>();
const appliedListeners = new Set<ProfileAppliedListener>();

const emit = (patch: Partial<CloudSyncState>): void => {
  state = { ...state, ...patch };
  for (const listener of stateListeners) listener(state);
};

const emitApplied = (source: 'cloud' | 'local', profile: PlayerProfile): void => {
  for (const listener of appliedListeners) listener(source, profile);
};

const toAccount = (user: User): CloudAccount => {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fullName = typeof meta.full_name === 'string' && meta.full_name.trim() ? meta.full_name.trim() : null;
  const name = typeof meta.name === 'string' && meta.name.trim() ? meta.name.trim() : null;
  const email = user.email ?? '';
  const fallback = email ? email.split('@')[0]! : 'Player';
  return {
    id: user.id,
    email,
    name: fullName ?? name ?? fallback,
  };
};

const clearUploadTimer = (): void => {
  if (uploadTimer !== null) {
    clearTimeout(uploadTimer);
    uploadTimer = null;
  }
};

const uploadProfile = async (userId: string, profile: PlayerProfile): Promise<boolean> => {
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  emit({ status: 'syncing', error: null });
  const now = new Date().toISOString();
  const { error } = await supabase
    .from(TABLE)
    .upsert({ user_id: userId, profile, updated_at: now }, { onConflict: 'user_id' });

  if (error) {
    emit({ status: 'error', error: error.message });
    return false;
  }

  emit({ status: 'synced', lastSyncedAt: now, conflict: null, error: null });
  return true;
};

const flushPendingUpload = async (): Promise<void> => {
  clearUploadTimer();
  const profile = pendingUpload;
  pendingUpload = null;
  if (!profile || !state.account || state.conflict) return;
  await uploadProfile(state.account.id, profile);
};

const scheduleUpload = (profile: PlayerProfile): void => {
  if (!state.account || state.conflict) return;
  pendingUpload = profile;
  clearUploadTimer();
  uploadTimer = setTimeout(() => {
    void flushPendingUpload();
  }, UPLOAD_DEBOUNCE_MS);
};

const pullAndReconcile = async (account: CloudAccount): Promise<void> => {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  clearUploadTimer();
  pendingUpload = null;
  emit({ account, status: 'syncing', error: null, conflict: null });

  const { data, error } = await supabase
    .from(TABLE)
    .select('user_id, profile, updated_at')
    .eq('user_id', account.id)
    .maybeSingle<ProfileRow>();

  if (error) {
    emit({ status: 'error', error: error.message });
    return;
  }

  const local = loadProfile();
  const cloud = data ? normalizeProfile(data.profile) : null;

  if (!cloud) {
    // First time this Google account plays: upload current local progress.
    await uploadProfile(account.id, local);
    return;
  }

  if (profilesEqual(local, cloud)) {
    emit({ status: 'synced', lastSyncedAt: data?.updated_at ?? new Date().toISOString(), conflict: null, error: null });
    return;
  }

  if (isDefaultProfile(local)) {
    // Brand-new device with no local progress: pull cloud save automatically.
    saveProfile(cloud, { skipSync: true });
    emit({ status: 'synced', lastSyncedAt: data?.updated_at ?? new Date().toISOString(), conflict: null, error: null });
    emitApplied('cloud', cloud);
    return;
  }

  // Both local and cloud have different progress: ask the player which save to keep.
  emit({
    status: 'conflict',
    conflict: {
      local,
      cloud,
      cloudUpdatedAt: data?.updated_at ?? null,
    },
    error: null,
  });
};

const handleSessionUser = (user: User | null): void => {
  if (!user) {
    syncedUserId = null;
    clearUploadTimer();
    pendingUpload = null;
    emit({
      status: state.configured ? 'signed-out' : 'unconfigured',
      account: null,
      lastSyncedAt: null,
      conflict: null,
      error: null,
    });
    return;
  }

  const account = toAccount(user);
  if (syncedUserId === account.id) {
    emit({ account });
    return;
  }
  syncedUserId = account.id;
  void pullAndReconcile(account);
};

/** Returns the current cloud-sync state snapshot. */
export const getCloudState = (): CloudSyncState => state;

/** Subscribes to cloud-sync state updates. Returns an unsubscribe function. */
export const subscribeCloudState = (listener: StateListener): (() => void) => {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
};

/** Subscribes to cloud/conflict profile replacements so active scenes can refresh. */
export const subscribeProfileApplied = (listener: ProfileAppliedListener): (() => void) => {
  appliedListeners.add(listener);
  return () => {
    appliedListeners.delete(listener);
  };
};

/** Initializes Google OAuth session tracking and automatic profile syncing. Safe to call repeatedly. */
export const initCloudSync = (): void => {
  if (initialized) return;
  initialized = true;

  const supabase = getSupabaseClient();
  if (!supabase) {
    emit({ configured: false, status: 'unconfigured' });
    return;
  }

  setProfileSyncListener((profile) => scheduleUpload(profile));

  if (typeof globalThis.window !== 'undefined') {
    const flushOnLeave = (): void => {
      if (pendingUpload) void flushPendingUpload();
    };
    globalThis.window.addEventListener('pagehide', flushOnLeave);
    if (typeof globalThis.document !== 'undefined') {
      globalThis.document.addEventListener('visibilitychange', () => {
        if (globalThis.document.visibilityState === 'hidden') flushOnLeave();
      });
    }
  }

  supabase.auth.onAuthStateChange((_event, session) => {
    handleSessionUser(session?.user ?? null);
  });

  void supabase.auth.getSession().then(({ data, error }) => {
    if (error) {
      emit({ status: 'error', error: error.message });
      return;
    }
    handleSessionUser(data.session?.user ?? null);
  });
};

/** Starts Google OAuth sign-in, returning to the current origin after consent. */
export const signInWithGoogle = async (): Promise<void> => {
  const supabase = getSupabaseClient();
  if (!supabase) {
    emit({ status: 'unconfigured', error: 'Cloud save is not configured in this build.' });
    return;
  }

  emit({ status: 'syncing', error: null });
  const redirectTo = typeof globalThis.window !== 'undefined' ? globalThis.window.location.origin : undefined;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: redirectTo ? { redirectTo } : undefined,
  });

  if (error) {
    emit({ status: 'error', error: error.message });
  }
};

/** Signs out of Google on this device (keeps local save intact). */
export const signOutGoogle = async (): Promise<void> => {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  await flushPendingUpload();
  const { error } = await supabase.auth.signOut();
  if (error) {
    emit({ status: 'error', error: error.message });
    return;
  }
  handleSessionUser(null);
};

/** Manually checks the cloud for updates from another device. */
export const syncNow = async (): Promise<void> => {
  if (!state.account) return;
  await flushPendingUpload();
  await pullAndReconcile(state.account);
};

/** Resolves a local-vs-cloud save conflict by keeping either the cloud or local save. */
export const resolveSaveConflict = async (choice: 'cloud' | 'local'): Promise<void> => {
  const { conflict, account } = state;
  if (!conflict || !account) return;

  if (choice === 'cloud') {
    saveProfile(conflict.cloud, { skipSync: true });
    emit({
      status: 'synced',
      lastSyncedAt: conflict.cloudUpdatedAt ?? new Date().toISOString(),
      conflict: null,
      error: null,
    });
    emitApplied('cloud', conflict.cloud);
    return;
  }

  const ok = await uploadProfile(account.id, conflict.local);
  if (ok) {
    emitApplied('local', conflict.local);
  }
};

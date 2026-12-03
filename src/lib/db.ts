import type { ActivityEntry, AudioProject, StudioSettings, VoiceCharacter } from '../types';
import { DEFAULT_SETTINGS } from './constants';

const DB_NAME = 'suara_ai_studio_db';
const DB_VERSION = 1;

const STORES = {
  PROJECTS: 'projects',
  CHARACTERS: 'voice_characters',
  ACTIVITIES: 'activities',
  PREFS: 'preferences',
} as const;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.PROJECTS)) {
        const store = db.createObjectStore(STORES.PROJECTS, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.CHARACTERS)) {
        db.createObjectStore(STORES.CHARACTERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.ACTIVITIES)) {
        db.createObjectStore(STORES.ACTIVITIES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.PREFS)) {
        db.createObjectStore(STORES.PREFS, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

async function putInStore<T>(storeName: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function deleteFromStore(storeName: string, key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function getPref<T>(key: string, fallback: T): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.PREFS, 'readonly');
    const req = tx.objectStore(STORES.PREFS).get(key);
    req.onsuccess = () => {
      const row = req.result as { key: string; value: T } | undefined;
      resolve(row ? row.value : fallback);
    };
    req.onerror = () => reject(req.error);
  });
}

async function setPref<T>(key: string, value: T): Promise<void> {
  await putInStore(STORES.PREFS, { key, value });
}

// Projects
export async function listProjects(): Promise<AudioProject[]> {
  const items = await getAllFromStore<AudioProject>(STORES.PROJECTS);
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveProject(project: AudioProject): Promise<void> {
  await putInStore(STORES.PROJECTS, project);
}

export async function deleteProject(id: string): Promise<void> {
  await deleteFromStore(STORES.PROJECTS, id);
}

// Voice Characters
export async function listVoiceCharacters(): Promise<VoiceCharacter[]> {
  const items = await getAllFromStore<VoiceCharacter>(STORES.CHARACTERS);
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveVoiceCharacter(char: VoiceCharacter): Promise<void> {
  await putInStore(STORES.CHARACTERS, char);
}

export async function deleteVoiceCharacter(id: string): Promise<void> {
  await deleteFromStore(STORES.CHARACTERS, id);
}

// Favorite Voices
export async function getFavoriteVoices(): Promise<string[]> {
  return getPref<string[]>('favorite_voices', []);
}

export async function setFavoriteVoices(ids: string[]): Promise<void> {
  await setPref('favorite_voices', ids);
}

// Settings
export async function getStudioSettings(): Promise<StudioSettings> {
  const stored = await getPref<Partial<StudioSettings>>('studio_settings', {});
  const rawTheme: string = (stored.theme as string) || '';
  let mappedTheme: StudioSettings['theme'] = DEFAULT_SETTINGS.theme;
  if (rawTheme === 'dark' || rawTheme === 'studio-dark') {
    mappedTheme = 'studio-dark';
  } else if (rawTheme === 'light' || rawTheme === 'studio-light') {
    mappedTheme = 'studio-light';
  } else if (rawTheme === 'midnight-amber' || rawTheme === 'emerald-broadcast') {
    mappedTheme = rawTheme;
  }
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    theme: mappedTheme,
  };
}

export async function saveStudioSettings(settings: StudioSettings): Promise<void> {
  await setPref('studio_settings', settings);
}

// Activity Log
export async function listActivities(): Promise<ActivityEntry[]> {
  const items = await getAllFromStore<ActivityEntry>(STORES.ACTIVITIES);
  return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, 40);
}

export async function addActivity(entry: Omit<ActivityEntry, 'id' | 'timestamp'>): Promise<ActivityEntry> {
  const full: ActivityEntry = {
    ...entry,
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
  };
  await putInStore(STORES.ACTIVITIES, full);
  return full;
}

// Full Backup & Restore (JSON including audio base64 & metadata)
export interface StudioBackupPayload {
  app: 'SUARA_AI_STUDIO';
  version: 1;
  exportedAt: number;
  projects: AudioProject[];
  voiceCharacters: VoiceCharacter[];
  favoriteVoices: string[];
  settings: StudioSettings;
  activities: ActivityEntry[];
}

export async function exportFullBackup(): Promise<StudioBackupPayload> {
  const [projects, voiceCharacters, favoriteVoices, settings, activities] = await Promise.all([
    listProjects(),
    listVoiceCharacters(),
    getFavoriteVoices(),
    getStudioSettings(),
    listActivities(),
  ]);

  return {
    app: 'SUARA_AI_STUDIO',
    version: 1,
    exportedAt: Date.now(),
    projects,
    voiceCharacters,
    favoriteVoices,
    settings,
    activities,
  };
}

export async function restoreFullBackup(payload: StudioBackupPayload): Promise<{
  projectsCount: number;
  charactersCount: number;
}> {
  if (!payload || payload.app !== 'SUARA_AI_STUDIO' || !Array.isArray(payload.projects)) {
    throw new Error('Format file backup tidak valid untuk SUARA AI STUDIO.');
  }

  for (const p of payload.projects) {
    if (p?.id && p?.title) {
      await saveProject(p);
    }
  }
  if (Array.isArray(payload.voiceCharacters)) {
    for (const c of payload.voiceCharacters) {
      if (c?.id && c?.name) {
        await saveVoiceCharacter(c);
      }
    }
  }
  if (Array.isArray(payload.favoriteVoices)) {
    await setFavoriteVoices(payload.favoriteVoices);
  }
  if (payload.settings) {
    await saveStudioSettings({ ...DEFAULT_SETTINGS, ...payload.settings });
  }
  if (Array.isArray(payload.activities)) {
    for (const a of payload.activities) {
      if (a?.id) {
        await putInStore(STORES.ACTIVITIES, a);
      }
    }
  }

  return {
    projectsCount: payload.projects.length,
    charactersCount: payload.voiceCharacters?.length ?? 0,
  };
}

export async function clearAllStudioData(): Promise<void> {
  const db = await openDb();
  const storeNames = [STORES.PROJECTS, STORES.CHARACTERS, STORES.ACTIVITIES, STORES.PREFS];
  await Promise.all(
    storeNames.map(
      (name) =>
        new Promise<void>((resolve, reject) => {
          const tx = db.transaction(name, 'readwrite');
          const req = tx.objectStore(name).clear();
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        })
    )
  );
}

import { APP_CONFIG } from '../config';
import type { FeedbackEntry, VoteOption } from '../types/trip';

export function getSavedAppsScriptUrl(): string {
  if (typeof window === 'undefined') return APP_CONFIG.defaultAppsScriptUrl;
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get('api');
  if (fromQuery && fromQuery.startsWith('https://script.google.com/')) {
    localStorage.setItem(APP_CONFIG.storageKeys.appsScriptUrl, fromQuery);
    return fromQuery;
  }
  return localStorage.getItem(APP_CONFIG.storageKeys.appsScriptUrl) || APP_CONFIG.defaultAppsScriptUrl;
}

export function saveAppsScriptUrl(url: string): void {
  localStorage.setItem(APP_CONFIG.storageKeys.appsScriptUrl, url.trim());
}

export function loadLocalFeedback(): FeedbackEntry[] {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKeys.localFeedback);
    return raw ? (JSON.parse(raw) as FeedbackEntry[]) : [];
  } catch {
    return [];
  }
}

function saveLocalFeedback(entries: FeedbackEntry[]): void {
  localStorage.setItem(APP_CONFIG.storageKeys.localFeedback, JSON.stringify(entries));
}

export async function fetchFeedback(scriptUrl: string): Promise<{
  entries: FeedbackEntry[];
  source: 'remote' | 'local';
  error?: string;
}> {
  const local = loadLocalFeedback();
  if (!scriptUrl) {
    return { entries: local, source: 'local' };
  }
  try {
    const sep = scriptUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${scriptUrl}${sep}action=feedback`, { method: 'GET' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { ok: boolean; entries?: FeedbackEntry[]; error?: string };
    if (!data.ok || !Array.isArray(data.entries)) {
      throw new Error(data.error || 'Invalid Apps Script response');
    }
    return { entries: data.entries, source: 'remote' };
  } catch (err) {
    return {
      entries: local,
      source: 'local',
      error: err instanceof Error ? err.message : 'Failed to reach Apps Script',
    };
  }
}

export async function submitFeedback(
  scriptUrl: string,
  payload: {
    destinationId: string;
    author: string;
    vote: VoteOption;
    comment: string;
  }
): Promise<{ entry: FeedbackEntry; source: 'remote' | 'local'; error?: string }> {
  const fallbackEntry: FeedbackEntry = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    destinationId: payload.destinationId,
    author: payload.author,
    vote: payload.vote,
    comment: payload.comment,
    createdAt: new Date().toISOString(),
  };

  if (!scriptUrl) {
    const updated = [fallbackEntry, ...loadLocalFeedback()];
    saveLocalFeedback(updated);
    return { entry: fallbackEntry, source: 'local' };
  }

  try {
    // text/plain prevents CORS preflight OPTIONS errors with Google Apps Script Web Apps
    const res = await fetch(scriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { ok: boolean; entry?: FeedbackEntry; error?: string };
    if (!data.ok || !data.entry) {
      throw new Error(data.error || 'Apps Script rejected entry');
    }
    return { entry: data.entry, source: 'remote' };
  } catch (err) {
    const updated = [fallbackEntry, ...loadLocalFeedback()];
    saveLocalFeedback(updated);
    return {
      entry: fallbackEntry,
      source: 'local',
      error: err instanceof Error ? err.message : 'Could not post to Apps Script; saved locally',
    };
  }
}

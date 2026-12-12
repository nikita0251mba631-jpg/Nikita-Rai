import type { AuthSession, HistoryEntry, UserAccount } from '../types';

const USERS_KEY = 'analytics_advisor_users_v1';
const SESSION_KEY = 'analytics_advisor_session_v1';
const HISTORY_PREFIX = 'analytics_advisor_history_v1_';
const THEME_KEY = 'analytics_advisor_theme_v1';

function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateSaltHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bufferToHex(bytes.buffer);
}

export async function hashPasswordWithSalt(password: string, saltHex: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${saltHex}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bufferToHex(digest);
}

export function loadUsers(): UserAccount[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUsers(users: UserAccount[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function getSavedSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed || !parsed.userId || !parsed.name) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

export async function registerUser(
  name: string,
  email: string,
  password: string
): Promise<AuthSession> {
  const normalizedEmail = email.trim().toLowerCase();
  const trimmedName = name.trim();

  const users = loadUsers();
  const exists = users.some((u) => u.email.toLowerCase() === normalizedEmail);
  if (exists) {
    throw new Error('An account with this email already exists. Please log in instead.');
  }

  const salt = generateSaltHex(16);
  const passwordHash = await hashPasswordWithSalt(password, salt);
  const id = crypto.randomUUID ? crypto.randomUUID() : `user_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const newUser: UserAccount = {
    id,
    name: trimmedName,
    email: normalizedEmail,
    passwordHash,
    salt,
    createdAt: new Date().toISOString(),
  };

  saveUsers([...users, newUser]);

  const session: AuthSession = {
    userId: newUser.id,
    name: newUser.name,
    email: newUser.email,
    isGuest: false,
    loggedInAt: new Date().toISOString(),
  };
  saveSession(session);
  return session;
}

export async function loginUser(email: string, password: string): Promise<AuthSession> {
  const normalizedEmail = email.trim().toLowerCase();
  const users = loadUsers();
  const user = users.find((u) => u.email.toLowerCase() === normalizedEmail);

  if (!user) {
    throw new Error('No account found with that email address.');
  }

  const attemptedHash = await hashPasswordWithSalt(password, user.salt);
  if (attemptedHash !== user.passwordHash) {
    throw new Error('Incorrect password. Please check your credentials and try again.');
  }

  const session: AuthSession = {
    userId: user.id,
    name: user.name,
    email: user.email,
    isGuest: false,
    loggedInAt: new Date().toISOString(),
  };
  saveSession(session);
  return session;
}

export function loginAsGuest(): AuthSession {
  const session: AuthSession = {
    userId: 'guest',
    name: 'Guest Analyst',
    email: 'guest@local.session',
    isGuest: true,
    loggedInAt: new Date().toISOString(),
  };
  saveSession(session);
  return session;
}

export function loadUserHistory(userId: string): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(`${HISTORY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistoryEntry(userId: string, entry: HistoryEntry): HistoryEntry[] {
  const current = loadUserHistory(userId);
  const filtered = current.filter((item) => item.id !== entry.id);
  // Keep latest 20 entries per user to stay safely within localStorage quota
  const updated = [entry, ...filtered].slice(0, 20);
  try {
    localStorage.setItem(`${HISTORY_PREFIX}${userId}`, JSON.stringify(updated));
  } catch {
    // If quota is tight, trim previewRows from older entries
    const compact = updated.map((item, idx) =>
      idx === 0 ? item : { ...item, previewRows: item.previewRows.slice(0, 5), sampleRowsForAi: item.sampleRowsForAi.slice(0, 5) }
    );
    localStorage.setItem(`${HISTORY_PREFIX}${userId}`, JSON.stringify(compact.slice(0, 10)));
    return compact.slice(0, 10);
  }
  return updated;
}

export function deleteHistoryEntry(userId: string, entryId: string): HistoryEntry[] {
  const current = loadUserHistory(userId);
  const updated = current.filter((item) => item.id !== entryId);
  localStorage.setItem(`${HISTORY_PREFIX}${userId}`, JSON.stringify(updated));
  return updated;
}

export function getSavedTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore
  }
  return 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

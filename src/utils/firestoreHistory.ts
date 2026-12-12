import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { AdvisorReport, ChatMessage, DatasetProfile, GeminiModelId, HistoryEntry } from '../types';

const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

function assertValidId(id: string, label: string): void {
  if (!id || id.length > 128 || !ID_PATTERN.test(id)) {
    throw new Error(`Invalid ${label} format.`);
  }
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function sanitizeRowArray(rows: Record<string, unknown>[], maxCount: number): Record<string, unknown>[] {
  return rows.slice(0, maxCount).map((row) => {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      if (v === undefined) continue;
      if (v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        clean[k] = typeof v === 'number' && !Number.isFinite(v) ? null : v;
      } else {
        clean[k] = String(v);
      }
    }
    return clean;
  });
}

function sanitizeChatMessages(messages: ChatMessage[]): Array<Record<string, string>> {
  return messages.slice(-100).map((m) => ({
    id: String(m.id).slice(0, 128),
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: String(m.content).slice(0, 10000),
    timestamp: String(m.timestamp).slice(0, 64),
  }));
}

export async function ensureUserProfile(user: User): Promise<void> {
  assertValidId(user.uid, 'userId');
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Analytics User').slice(0, 120);
  const email = (user.email || '').slice(0, 254);

  if (!email) {
    throw new Error('Verified email address is required for cloud profile sync.');
  }

  try {
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName,
        email,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function saveAnalysisToFirestore(
  user: User,
  entry: HistoryEntry
): Promise<void> {
  assertValidId(user.uid, 'userId');
  assertValidId(entry.id, 'analysisId');

  await ensureUserProfile(user);

  const docPath = `users/${user.uid}/analyses/${entry.id}`;
  const docRef = doc(db, 'users', user.uid, 'analyses', entry.id);

  const payload = {
    ownerId: user.uid,
    datasetName: (entry.datasetName || 'dataset.csv').slice(0, 240),
    sheetName: (entry.sheetName ?? '').slice(0, 120),
    model: entry.model === 'gemini-2.5-pro' ? 'gemini-2.5-pro' : 'gemini-2.5-flash',
    businessContext: (entry.businessContext ?? '').slice(0, 2000),
    dataQualityScore: Math.max(0, Math.min(100, Number(entry.profile.quality.dataQualityScore) || 0)),
    totalRows: Math.max(0, Number(entry.profile.quality.totalRows) || 0),
    totalColumns: Math.max(0, Number(entry.profile.quality.totalColumns) || 0),
    profileData: stripUndefined(entry.profile),
    previewRows: sanitizeRowArray(entry.previewRows, 10),
    sampleRowsForAi: sanitizeRowArray(entry.sampleRowsForAi, 25),
    reportData: stripUndefined(entry.report),
    chatMessages: sanitizeChatMessages(entry.chatMessages ?? []),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateAnalysisChatInFirestore(
  user: User,
  analysisId: string,
  chatMessages: ChatMessage[]
): Promise<void> {
  assertValidId(user.uid, 'userId');
  assertValidId(analysisId, 'analysisId');

  const docPath = `users/${user.uid}/analyses/${analysisId}`;
  const docRef = doc(db, 'users', user.uid, 'analyses', analysisId);

  try {
    await updateDoc(docRef, {
      chatMessages: sanitizeChatMessages(chatMessages),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function loadAnalysesFromFirestore(user: User): Promise<HistoryEntry[]> {
  assertValidId(user.uid, 'userId');
  const colPath = `users/${user.uid}/analyses`;

  try {
    const q = query(
      collection(db, 'users', user.uid, 'analyses'),
      where('ownerId', '==', user.uid),
      limit(25)
    );
    const snapshot = await getDocs(q);
    const entries: HistoryEntry[] = snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      const createdTs = data.createdAt;
      const createdAt =
        createdTs instanceof Timestamp
          ? createdTs.toDate().toISOString()
          : typeof createdTs === 'string'
          ? createdTs
          : new Date().toISOString();

      return {
        id: docSnap.id,
        userId: user.uid,
        datasetName: String(data.datasetName ?? 'dataset'),
        sheetName: data.sheetName ? String(data.sheetName) : undefined,
        createdAt,
        model: (data.model === 'gemini-2.5-pro' ? 'gemini-2.5-pro' : 'gemini-2.5-flash') as GeminiModelId,
        businessContext: String(data.businessContext ?? ''),
        profile: data.profileData as DatasetProfile,
        previewRows: Array.isArray(data.previewRows) ? data.previewRows : [],
        sampleRowsForAi: Array.isArray(data.sampleRowsForAi) ? data.sampleRowsForAi : [],
        report: data.reportData as AdvisorReport,
        chatMessages: Array.isArray(data.chatMessages) ? (data.chatMessages as ChatMessage[]) : [],
      };
    });

    entries.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return entries;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function deleteAnalysisFromFirestore(
  user: User,
  analysisId: string
): Promise<void> {
  assertValidId(user.uid, 'userId');
  assertValidId(analysisId, 'analysisId');
  const docPath = `users/${user.uid}/analyses/${analysisId}`;

  try {
    await deleteDoc(doc(db, 'users', user.uid, 'analyses', analysisId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

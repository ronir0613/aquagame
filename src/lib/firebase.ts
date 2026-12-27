import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { PersistedGameState } from '../types/game';
import { SAVE_SCHEMA_VERSION, SAVE_STORAGE_KEY } from '../systems/SaveSystem';

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

/** Recursively removes keys with `undefined` values so Firestore accepts the document cleanly. */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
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

export async function signInWithGoogleAccount(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  await syncUserProfile(result.user);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function syncUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const existingSnap = await getDoc(ref);
    const baseFields: Record<string, unknown> = {
      displayName: (user.displayName || 'Aquarium Keeper').slice(0, 120),
      updatedAt: serverTimestamp(),
    };
    if (user.email) {
      baseFields.email = user.email.slice(0, 254);
    }
    if (user.photoURL) {
      baseFields.photoUrl = user.photoURL.slice(0, 600);
    }

    if (existingSnap.exists()) {
      await setDoc(ref, baseFields, { merge: true });
    } else {
      await setDoc(ref, {
        ...baseFields,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveAquariumToCloud(
  user: User,
  state: PersistedGameState
): Promise<number> {
  await syncUserProfile(user);
  const path = `users/${user.uid}/aquariums/primary`;
  const ref = doc(db, 'users', user.uid, 'aquariums', 'primary');
  const savedAt = Date.now();

  const cleaned = stripUndefined({
    version: SAVE_SCHEMA_VERSION,
    coins: Math.max(0, Math.min(100000000, Number.isFinite(state.coins) ? state.coins : 0)),
    foodCount: Math.max(0, Math.min(100000, Number.isFinite(state.foodCount) ? state.foodCount : 0)),
    foodInventory: state.foodInventory,
    medicineCount: Math.max(0, Math.min(10000, Number.isFinite(state.medicineCount) ? state.medicineCount : 0)),
    fish: state.fish.slice(0, 100),
    memorial: state.memorial.slice(0, 200),
    decorations: state.decorations.slice(0, 120),
    ownedSubstrates: state.ownedSubstrates.slice(0, 30),
    ownedUpgrades: state.ownedUpgrades.slice(0, 30),
    ownedStyles: state.ownedStyles.slice(0, 200),
    customization: state.customization,
    ...(state.customTerrain ? { customTerrain: state.customTerrain.slice(0, 4096) } : {}),
    conditions: state.conditions,
    progress: state.progress,
    settings: state.settings,
    savedAt,
  });

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await setDoc(
        ref,
        {
          ...cleaned,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      await setDoc(ref, {
        ...cleaned,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return savedAt;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadAquariumFromCloud(user: User): Promise<PersistedGameState | null> {
  const path = `users/${user.uid}/aquariums/primary`;
  const ref = doc(db, 'users', user.uid, 'aquariums', 'primary');
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    if (!data || data.version !== SAVE_SCHEMA_VERSION) return null;
    if (!Array.isArray(data.fish) || !data.conditions || !data.progress) return null;

    const restored: PersistedGameState = {
      version: SAVE_SCHEMA_VERSION,
      coins: Number(data.coins ?? 0),
      foodCount: Number(data.foodCount ?? 0),
      foodInventory: data.foodInventory as PersistedGameState['foodInventory'],
      medicineCount: Number(data.medicineCount ?? 0),
      fish: data.fish as PersistedGameState['fish'],
      memorial: (Array.isArray(data.memorial) ? data.memorial : []) as PersistedGameState['memorial'],
      decorations: (Array.isArray(data.decorations) ? data.decorations : []) as PersistedGameState['decorations'],
      ownedSubstrates: (Array.isArray(data.ownedSubstrates) ? data.ownedSubstrates : []) as PersistedGameState['ownedSubstrates'],
      ownedUpgrades: (Array.isArray(data.ownedUpgrades) ? data.ownedUpgrades : []) as PersistedGameState['ownedUpgrades'],
      ownedStyles: (Array.isArray(data.ownedStyles) ? data.ownedStyles : []) as PersistedGameState['ownedStyles'],
      customization: data.customization as PersistedGameState['customization'],
      ...(Array.isArray(data.customTerrain) ? { customTerrain: data.customTerrain as number[] } : {}),
      conditions: data.conditions as PersistedGameState['conditions'],
      progress: data.progress as PersistedGameState['progress'],
      settings: data.settings as PersistedGameState['settings'],
      savedAt: typeof data.savedAt === 'number' ? data.savedAt : Date.now(),
    };

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(restored));
    }
    return restored;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

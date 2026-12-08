import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const CANONICAL_WEB_ORIGIN = 'https://servisoft-gsm.vercel.app';

export function isTemporaryVercelPreviewHost(hostname: string): boolean {
  const lower = (hostname || '').trim().toLowerCase();
  if (!lower || lower === 'servisoft-gsm.vercel.app' || lower === 'alxoffice.vercel.app') {
    return false;
  }
  return (
    /^servisoft-gsm-[a-z0-9-]+\.vercel\.app$/.test(lower) ||
    /^[a-z0-9-]+-tienda8\.vercel\.app$/.test(lower)
  );
}

export function isUnsupportedPopupProtocol(protocol: string): boolean {
  const clean = (protocol || '').trim().toLowerCase();
  return clean === 'file:' || clean === 'capacitor:' || clean === 'ionic:';
}

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(() => {
  // Keep default persistence if browser storage is restricted
});

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function prewarmGooglePopupResolver(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (isUnsupportedPopupProtocol(window.location.protocol)) return;
  try {
    const internalAuth = auth as unknown as {
      _popupRedirectResolver?: {
        _initialize?: (authInstance: typeof auth) => Promise<unknown>;
        _originValidation?: (authInstance: typeof auth) => Promise<unknown>;
      };
    };
    const resolverInstance = internalAuth._popupRedirectResolver;
    if (resolverInstance && typeof resolverInstance._initialize === 'function') {
      resolverInstance._initialize(auth).catch(() => {});
    }
    if (resolverInstance && typeof resolverInstance._originValidation === 'function') {
      resolverInstance._originValidation(auth).catch(() => {});
    }
  } catch {
    // ignore prewarm error
  }
}

prewarmGooglePopupResolver();
export { browserPopupRedirectResolver };

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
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

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type UserCredential,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Keep signed-in session active across mobile reloads, published URLs, and app updates
setPersistence(auth, browserLocalPersistence).catch(() => {});

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function isEmbeddedAndroidWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /; wv\)/i.test(ua) || (/\bAndroid\b/i.test(ua) && /\bVersion\/[\d.]+\b/i.test(ua) && !/Chrome\/[\d.]+ Mobile/i.test(ua));
}

export function formatFirebaseAuthError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error || '');
  const code = (error as { code?: string } | null)?.code || '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code.includes('popup-closed-by-user') || raw.includes('popup-closed-by-user')) {
    return 'Janela de login fechada antes de concluir.';
  }
  if (code.includes('unauthorized-domain') || raw.includes('unauthorized-domain')) {
    return `Domínio (${host || 'atual'}) ainda não autorizado no Firebase Auth. Adicione "${host}" em Firebase Console > Authentication > Settings > Authorized domains.`;
  }
  if (raw.includes('disallowed_useragent') || isEmbeddedAndroidWebView()) {
    return 'O Google bloqueia login dentro de WebView embutida de APK simples. Para entrar com Google no APK, gere o APK usando TWA/PWABuilder ou adicione Google Sign-In nativo.';
  }
  if (code.includes('network-request-failed') || raw.includes('network-request-failed')) {
    return 'Sem conexão com os servidores do Google/Firebase no momento.';
  }
  return raw || 'Falha ao conectar conta Google no Firebase.';
}

export async function signInWithGoogle(): Promise<UserCredential | null> {
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const code = (err as { code?: string } | null)?.code || '';
    const msg = err instanceof Error ? err.message : String(err || '');
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      code === 'auth/cancelled-popup-request' ||
      msg.includes('popup-blocked') ||
      msg.includes('operation-not-supported')
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function checkGoogleRedirectResult(): Promise<{
  credential: UserCredential | null;
  errorMessage: string | null;
}> {
  try {
    const credential = await getRedirectResult(auth);
    return { credential, errorMessage: null };
  } catch (err) {
    return { credential: null, errorMessage: formatFirebaseAuthError(err) };
  }
}

export async function signOutUser() {
  return signOut(auth);
}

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

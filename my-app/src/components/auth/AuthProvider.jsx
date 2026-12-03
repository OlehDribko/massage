'use client';

import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from 'react';

import {
  API_BASE_URL,
  AUTH_ENABLED,
  FIREBASE_AUTH_EMULATOR_URL,
  FIREBASE_OPTIONS,
} from '@/config/auth';
import { readAccountHint } from '@/lib/auth/accountHint';
import { createAuthController } from '@/lib/auth/controller';
import { loadFirebase } from '@/lib/auth/firebase';
import { accountStatus } from '@/lib/auth/session';

// After the page has settled: a remembered account is restored without
// competing with the first paint and hydration.
function whenIdle(task) {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(task, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(task, 1);
  return () => window.clearTimeout(id);
}

// One controller per browser page, shared by every component and kept across
// client-side navigation. Never created on the server.
let browserController = null;

function getController() {
  if (!AUTH_ENABLED || typeof window === 'undefined') return null;
  if (!browserController) {
    browserController = createAuthController({
      loadFirebase: () =>
        loadFirebase(FIREBASE_OPTIONS, {
          emulatorUrl: FIREBASE_AUTH_EMULATOR_URL,
        }),
      apiBaseUrl: API_BASE_URL,
    });
  }
  return browserController;
}

// Same object on the server and during hydration: nothing about the session
// is known yet, so the server HTML never claims a signed-in state.
const INITIAL_STATE = {
  phase: 'idle',
  error: null,
  sessionKnown: false,
  user: null,
  profile: { uid: null, status: 'idle', data: null, error: null },
  notice: null,
  optIn: null,
};
const noop = () => () => {};

const AuthContext = createContext(null);

/**
 * Wraps the page without making it a client tree: server components passed
 * as children stay server-rendered.
 *
 * Lazy session: the Firebase SDK is loaded and the session restored only
 * - where a component needs it (useAuthSession: sign-in, account, admin,
 *   booking, gift card request), or
 * - after idle time, for a visitor whose last known state is an account
 *   (lib/auth/accountHint.js): the header, newsletter and opt-in notice
 *   then follow the real session as before.
 * Anyone else browsing public pages loads no SDK and makes no auth request;
 * the header keeps its first-paint label («Se connecter» by default).
 */
export default function AuthProvider({ children }) {
  const controller = getController();

  useEffect(() => {
    if (!controller || readAccountHint() !== 'member') return undefined;
    return whenIdle(() => controller.start());
  }, [controller]);

  return (
    <AuthContext.Provider value={controller}>{children}</AuthContext.Provider>
  );
}

/**
 * Session snapshot for the UI, without starting the session (header,
 * newsletter: they follow it once something else has started it).
 * `enabled` is false while the Firebase/API configuration is missing.
 */
export function useAuth() {
  const controller = useContext(AuthContext);
  const state = useSyncExternalStore(
    controller ? controller.subscribe : noop,
    controller ? controller.getSnapshot : () => INITIAL_STATE,
    () => INITIAL_STATE
  );

  return {
    enabled: AUTH_ENABLED,
    controller,
    state,
    status: AUTH_ENABLED ? accountStatus(state) : 'unavailable',
  };
}

/**
 * useAuth() for a component that needs the session itself: starts it
 * (idempotent — any number of components and Strict Mode share one start).
 */
export function useAuthSession() {
  const auth = useAuth();
  const { controller } = auth;
  useEffect(() => {
    controller?.start();
  }, [controller]);
  return auth;
}

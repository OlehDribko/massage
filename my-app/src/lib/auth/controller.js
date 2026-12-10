/*
 * The single owner of the browser session (docs: Massage-backend
 * docs/auth-and-profiles.md, section 5). React only subscribes to it, so
 * re-renders and Strict Mode cannot start a second session restore or a
 * parallel sync.
 *
 * Two independent parts of the state:
 * - Firebase session (`phase`, `user`): who is signed in;
 * - backend profile (`profile`): role and confirmed data of THAT user.
 * A profile/API failure never signs the user out by itself, except for the
 * documented SESSION_REVOKED / ACCOUNT_DISABLED / INVALID_TOKEN cases.
 *
 * Firebase is injected (`loadFirebase`), which keeps this file free of SDK
 * imports and testable with a fake.
 *
 * Lazy session: no anonymous (guest) session is ever created. A visitor
 * without an account is simply «no user» once Firebase has restored (or
 * ruled out) a persisted session; sign-up and Google create the account
 * directly. A guest session persisted by an earlier version is still
 * restored and linked (same UID) as before. `start()` runs only where the
 * session is needed (AuthProvider: useAuthSession, or a remembered account).
 */

import { validatorFor } from '../api/contract.js';
import { ApiError, apiRequest } from './session.js';

// Profile answers are checked before role or readiness is trusted.
const checkSynced = validatorFor('syncedProfile');
const checkProfile = validatorFor('profile');

const EMPTY_PROFILE = {
  uid: null,
  status: 'idle',
  data: null,
  error: null,
};

const MAX_AUTO_RETRY_SECONDS = 30;

/** Sync body for an explicitly ticked sign-up checkbox, else nothing. */
function optInBody(consentTextVersion) {
  return consentTextVersion
    ? { marketingOptIn: true, marketingConsentTextVersion: consentTextVersion }
    : undefined;
}

function toUser(user) {
  if (!user) return null;
  return {
    uid: user.uid,
    isAnonymous: user.isAnonymous,
    email: user.email ?? null,
    emailVerified: user.emailVerified,
    // Sign-in methods linked to the account ('password', 'google.com').
    providers: (user.providerData ?? []).map((info) => info.providerId),
  };
}

const needsRecentLogin = (error) =>
  error?.code === 'auth/requires-recent-login' ||
  error?.code === 'auth/user-token-expired';

export function createAuthController({
  loadFirebase,
  apiBaseUrl,
  fetchImpl,
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
}) {
  let state = {
    phase: 'idle', // idle → starting → ready | error
    error: null,
    // True once Firebase has restored (or ruled out) a persisted session:
    // from then on "no permanent account" is known.
    sessionKnown: false,
    user: null,
    profile: EMPTY_PROFILE,
    notice: null, // 'session_revoked' | 'account_disabled'
    // `marketingOptIn` of the sign-up sync that carried the checkbox (shown
    // once, then cleared by the UI).
    optIn: null,
  };
  const listeners = new Set();

  let fb = null;
  let startPromise = null;
  let unsubscribeAuth = null;
  // While a sign-in/link flow runs, Firebase may switch tokens under us;
  // automatic syncs and their error handling wait for the flow's own sync.
  let flowDepth = 0;
  let syncSeq = 0;
  let inFlight = null; // { uid, seq, promise }
  let retryTimer = null;
  const autoRetried = new Set(); // uids that already got their one auto-retry
  let invalidTokenSignOut = false;

  const set = (patch) => {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  };

  const currentUid = () => fb?.currentUser()?.uid ?? null;

  const cancelRetry = () => {
    if (retryTimer !== null) clearTimer(retryTimer);
    retryTimer = null;
  };

  const request = (user, path, options = {}) =>
    apiRequest({
      baseUrl: apiBaseUrl,
      path,
      getToken: (force) => user.getIdToken(force),
      fetchImpl,
      ...options,
    });

  /**
   * 403 ACCOUNT_DELETED: the profile was erased but the Firebase user was
   * not removed (DELETE /api/me answered 502 and was not repeated). The
   * same call with this token finishes the deletion; then the session ends
   * either way.
   */
  async function finishDeletion(user) {
    try {
      await request(user, '/api/me', { method: 'DELETE' });
    } catch {
      // Already complete (401) or still failing: nothing more to do here.
    }
    if (currentUid() === user.uid) await signOut();
  }

  async function handleSyncError(user, error) {
    const code = error instanceof ApiError ? error.code : 'UNKNOWN';

    if (flowDepth === 0 && code === 'SESSION_REVOKED') {
      set({ notice: 'session_revoked' });
      await signOut();
      return;
    }
    if (code === 'ACCOUNT_DISABLED') {
      set({ notice: 'account_disabled' });
      await signOut();
      return;
    }
    if (code === 'ACCOUNT_DELETED') {
      await finishDeletion(user);
      return;
    }
    // Still invalid after the forced refresh: the account was deleted or the
    // token belongs to another project. A guest keeps its session (signing
    // out would only create the same problem again); a permanent account is
    // signed out once per page load.
    if (
      flowDepth === 0 &&
      code === 'INVALID_TOKEN' &&
      !user.isAnonymous &&
      !invalidTokenSignOut
    ) {
      invalidTokenSignOut = true;
      await signOut();
      return;
    }

    set({
      profile: {
        ...state.profile,
        status: 'error',
        error: {
          code,
          retryAfterSeconds: error?.retryAfterSeconds,
          requestId: error?.requestId ?? null,
        },
      },
    });

    // Documented: retry after Retry-After. Once per user, then manual only.
    if (code === 'AUTH_UNAVAILABLE' && !autoRetried.has(user.uid)) {
      autoRetried.add(user.uid);
      const seconds = Math.min(
        Math.max(error.retryAfterSeconds ?? 5, 1),
        MAX_AUTO_RETRY_SECONDS
      );
      cancelRetry();
      retryTimer = setTimer(() => {
        retryTimer = null;
        if (currentUid() === user.uid) syncProfile(user, { force: true });
      }, seconds * 1000);
    }
  }

  /**
   * POST /api/me/sync for `user`. Concurrent calls for the same user share
   * one request unless `force` (after sign-in, linking, email verification).
   * A response is applied only if it is the latest request AND the user is
   * still the current one, so a slow answer never overwrites another
   * account's profile.
   */
  function syncProfile(user, { force = false, body } = {}) {
    if (!apiBaseUrl) {
      set({
        profile: {
          uid: user.uid,
          status: 'error',
          data: null,
          error: { code: 'NOT_CONFIGURED' },
        },
      });
      return Promise.resolve();
    }
    if (!force && inFlight && inFlight.uid === user.uid) {
      return inFlight.promise;
    }

    const seq = ++syncSeq;
    const keep = state.profile.uid === user.uid ? state.profile.data : null;
    set({
      profile: { uid: user.uid, status: 'loading', data: keep, error: null },
    });

    const isStale = () => seq !== syncSeq || currentUid() !== user.uid;
    const promise = request(user, '/api/me/sync', {
      method: 'POST',
      body,
      validate: checkSynced,
    })
      .then((response) => {
        if (isStale()) return;
        // The opt-in result belongs to this one sync, not to the profile.
        const { marketingOptIn, ...view } = response ?? {};
        set({
          profile: { uid: user.uid, status: 'ready', data: view, error: null },
          ...(marketingOptIn ? { optIn: marketingOptIn } : {}),
        });
      })
      .catch((error) => {
        if (isStale()) return;
        return handleSyncError(user, error);
      })
      .finally(() => {
        if (inFlight?.seq === seq) inFlight = null;
      });

    inFlight = { uid: user.uid, seq, promise };
    return promise;
  }

  function handleAuthChange(firebaseUser) {
    const previousUid = state.user?.uid ?? null;
    const nextUid = firebaseUser?.uid ?? null;

    if (previousUid !== nextUid) {
      // Account changed: drop everything that belonged to the previous one
      // before anything is rendered for the new one.
      cancelRetry();
      syncSeq += 1;
      inFlight = null;
      set({ user: toUser(firebaseUser), profile: EMPTY_PROFILE });
    } else {
      set({ user: toUser(firebaseUser) });
    }

    // Signed out (or the session vanished): no user, no new guest session.
    if (!firebaseUser) return;
    // A user restored before the subscription has no profile yet: sync it on
    // the first notification (once — syncProfile shares a running request).
    if (
      flowDepth === 0 &&
      (previousUid !== nextUid || state.profile.uid !== nextUid)
    ) {
      syncProfile(firebaseUser);
    }
  }

  async function bootstrap() {
    set({ phase: 'starting', error: null });
    try {
      fb = fb ?? (await loadFirebase());
      // Restore the persisted session first: until then «no user» is not
      // known yet (status 'loading', never a false «Se connecter»).
      await fb.authStateReady();
      // The header can show "Se connecter" / "Mon compte" now, without
      // waiting for the profile sync.
      set({ sessionKnown: true, user: toUser(fb.currentUser()) });
      if (!unsubscribeAuth) {
        // First notification: the restored user (→ sync) or none.
        unsubscribeAuth = fb.onAuthStateChanged(handleAuthChange);
      }
      set({ phase: 'ready' });
    } catch (error) {
      set({ phase: 'error', error: { code: error?.code ?? 'unknown' } });
    }
  }

  /** Idempotent: React effects may call it any number of times. */
  function start() {
    if (!startPromise) startPromise = bootstrap();
    return startPromise;
  }

  /** Manual retry after a failure; never loops on its own. */
  function retry() {
    if (state.phase === 'error') {
      startPromise = bootstrap();
      return startPromise;
    }
    if (state.phase === 'idle') return start();
    const user = fb?.currentUser();
    if (user) return syncProfile(user, { force: true });
    return Promise.resolve();
  }

  async function signOut() {
    cancelRetry();
    if (!fb) return; // never started: nobody is signed in here
    await fb.signOut();
    // onAuthStateChanged(null) clears the profile; no new guest session.
  }

  /**
   * Runs a sign-in/link flow, then refreshes the user and forces one sync
   * with the new token. `syncBody` goes with that one sync only (the
   * sign-up newsletter checkbox): later syncs never repeat it.
   */
  async function runFlow(flow, syncBody) {
    requireFirebase();
    flowDepth += 1;
    try {
      const result = await flow();
      const user = fb.currentUser();
      handleAuthChange(user);
      if (user) await syncProfile(user, { force: true, body: syncBody });
      return result;
    } finally {
      flowDepth -= 1;
    }
  }

  // Sign-in forms are shown only once the session is known (started);
  // synchronous, so the Google popup keeps the click's user activation.
  const requireFirebase = () => {
    if (!fb) {
      const error = new Error('Session not started');
      error.code = 'auth/not-started';
      throw error;
    }
    return fb;
  };

  const requireUser = () => {
    const user = fb?.currentUser();
    if (!user) {
      const error = new Error('No session');
      error.code = 'auth/no-current-user';
      throw error;
    }
    return user;
  };

  /**
   * New permanent account. A guest is linked (same UID → same profile), then
   * signed in again: adding a password revokes the guest's earlier tokens.
   * A verification email is sent (standard Firebase email).
   */
  function signUpWithEmail(email, password, { marketingConsent } = {}) {
    return runFlow(async () => {
      const current = fb.currentUser();
      if (current?.isAnonymous) {
        await fb.linkWithEmail(current, email, password);
        await fb.signInWithEmail(email, password);
      } else {
        await fb.createUserWithEmail(email, password);
      }
      try {
        await fb.sendEmailVerification(requireUser());
      } catch {
        // The account exists; the email can be sent again from /compte.
      }
    }, optInBody(marketingConsent));
  }

  /** Existing account with email + password (replaces the guest session). */
  function signInWithEmail(email, password) {
    return runFlow(() => fb.signInWithEmail(email, password));
  }

  /**
   * Google. A guest is linked; if this Google account already has its own
   * Firebase account, nothing is switched yet: the caller gets
   * `{ conflict }` and signs in to that account (guest data is not moved).
   * Firebase answers `credential-already-in-use` when the Google account
   * itself is taken, and `email-already-in-use` when its address belongs
   * to another account (e.g. made with e-mail + password): both are a sign
   * in, not a sign up — the visitor only wants to log in.
   */
  async function continueWithGoogle({ marketingConsent } = {}) {
    const syncBody = optInBody(marketingConsent);
    const current = requireFirebase().currentUser();
    if (!current?.isAnonymous) {
      return runFlow(() => fb.signInWithGoogle(), syncBody);
    }
    try {
      await runFlow(() => fb.linkWithGoogle(current), syncBody);
      return { linked: true };
    } catch (error) {
      if (
        error?.code === 'auth/credential-already-in-use' ||
        error?.code === 'auth/email-already-in-use'
      ) {
        const credential = fb.credentialFromError(error);
        if (credential) return { conflict: { credential } };
      }
      throw error;
    }
  }

  /**
   * Switch to the existing Google account. The sign-up checkbox goes along
   * (the visitor ticked it for this sign-up); the server applies it at most
   * once per address and never after an unsubscribe.
   */
  function confirmExistingGoogle(credential, { marketingConsent } = {}) {
    return runFlow(
      () => fb.signInWithCredential(credential),
      optInBody(marketingConsent)
    );
  }

  function sendPasswordReset(email) {
    return requireFirebase().sendPasswordResetEmail(email);
  }

  function resendVerification() {
    return fb.sendEmailVerification(requireUser());
  }

  /** "I clicked the link": reload the user, refresh the token, sync. */
  async function refreshVerification() {
    const user = requireUser();
    await fb.reloadUser(user);
    await user.getIdToken(true);
    set({ user: toUser(user) });
    return syncProfile(user, { force: true });
  }

  /**
   * Authenticated call for the current user (bookings, admin, profile…).
   * Documented session errors end the session as for the sync; everything
   * else is returned to the caller, never retried here (writes are not
   * repeated behind the user's back).
   */
  async function api(path, options = {}) {
    const user = fb?.currentUser();
    if (!user) throw new ApiError(401, 'AUTH_REQUIRED');
    try {
      return await request(user, path, options);
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === 'ACCOUNT_DELETED' &&
        currentUid() === user.uid
      ) {
        await finishDeletion(user);
      } else if (
        error instanceof ApiError &&
        (error.code === 'SESSION_REVOKED' ||
          error.code === 'ACCOUNT_DISABLED') &&
        currentUid() === user.uid
      ) {
        set({
          notice:
            error.code === 'SESSION_REVOKED'
              ? 'session_revoked'
              : 'account_disabled',
        });
        await signOut();
      }
      throw error;
    }
  }

  /** Loaded profile view of the current user, or null. */
  const currentProfile = () =>
    state.profile.uid === currentUid() ? state.profile.data : null;

  /** A fresh profile view from the API, kept only if the user is unchanged. */
  function applyProfileView(uid, view) {
    if (currentUid() !== uid) return;
    set({ profile: { uid, status: 'ready', data: view, error: null } });
  }

  /** PATCH /api/me — own `name` and `phone` only (null clears a field). */
  async function updateProfile(changes) {
    const uid = currentUid();
    const view = await api('/api/me', {
      method: 'PATCH',
      body: changes,
      validate: checkProfile,
    });
    applyProfileView(uid, view);
    return view;
  }

  /**
   * POST /api/me/marketing/subscription — the signed-in user's own address
   * (from the token; nothing in the body but the consent version). A
   * verified email is active at once and the answer carries `marketing`.
   */
  async function subscribeMarketing(consentTextVersion) {
    const uid = currentUid();
    const result = await api('/api/me/marketing/subscription', {
      method: 'POST',
      body: { consentTextVersion },
    });
    if (result?.marketing && currentUid() === uid) {
      const view = currentProfile();
      if (view) applyProfileView(uid, { ...view, marketing: result.marketing });
    }
    return result;
  }

  /** DELETE /api/me/marketing/subscription — returns the profile view. */
  async function unsubscribeMarketing() {
    const uid = currentUid();
    const view = await api('/api/me/marketing/subscription', {
      method: 'DELETE',
      validate: checkProfile,
    });
    applyProfileView(uid, view);
    return view;
  }

  /**
   * Email change through Firebase (`verifyBeforeUpdateEmail`): a link goes
   * to the new address; the profile gets it with the next sync after the
   * user signs in again.
   */
  function changeEmail(newEmail) {
    return fb.verifyBeforeUpdateEmail(requireUser(), newEmail);
  }

  /**
   * Runs a Firebase account change; if Firebase asks for a recent sign-in,
   * signs in again first (Google popup or the current password) and retries
   * once.
   */
  async function withRecentLogin(user, task, reauthenticate) {
    try {
      return await task();
    } catch (error) {
      if (!needsRecentLogin(error) || !reauthenticate) throw error;
      await reauthenticate();
      return task();
    }
  }

  /** The new sign-in methods are read by the profile with a fresh token. */
  async function afterAccountChange(user) {
    await fb.reloadUser(user);
    await user.getIdToken(true);
    set({ user: toUser(user) });
    return syncProfile(user, { force: true });
  }

  /**
   * « Add a password » (account without one, e.g. Google): links an email +
   * password credential to the same account, so the address also signs in
   * with it.
   */
  async function addPassword(password) {
    const user = requireUser();
    await withRecentLogin(
      user,
      () => fb.linkWithEmail(user, user.email, password),
      () => fb.reauthenticateWithGoogle(user)
    );
    await afterAccountChange(user);
  }

  /**
   * « Change the password ». With a password only, the current one is
   * checked first (Firebase re-authentication); with Google too, a Google
   * sign-in is asked only if Firebase wants a recent login.
   */
  async function changePassword({ current, password }) {
    const user = requireUser();
    const providers = toUser(user).providers;
    if (current) await fb.reauthenticateWithPassword(user, current);
    await withRecentLogin(
      user,
      () => fb.updatePassword(user, password),
      providers.includes('google.com')
        ? () => fb.reauthenticateWithGoogle(user)
        : null
    );
    await afterAccountChange(user);
  }

  /**
   * DELETE /api/me: the server erases the profile and deletes the Firebase
   * user. Then the local session ends (no new guest session). A 401
   * after an earlier complete deletion counts as deleted.
   */
  async function deleteAccount() {
    try {
      await api('/api/me', { method: 'DELETE' });
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) throw error;
    }
    await signOut();
  }

  return {
    start,
    retry,
    addPassword,
    changePassword,
    deleteAccount,
    signOut,
    signUpWithEmail,
    signInWithEmail,
    continueWithGoogle,
    confirmExistingGoogle,
    sendPasswordReset,
    resendVerification,
    refreshVerification,
    api,
    updateProfile,
    subscribeMarketing,
    unsubscribeMarketing,
    changeEmail,
    clearNotice: () => set({ notice: null }),
    clearOptIn: () => set({ optIn: null }),
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

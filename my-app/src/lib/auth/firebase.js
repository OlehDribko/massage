/*
 * The only place that talks to the Firebase SDK. Loaded with a dynamic
 * import only when the session starts (components/auth/AuthProvider.jsx),
 * so the SDK is neither in the server render nor in the JS of a public
 * page visited without an account.
 */

let sdkPromise = null;

/** Downloads the SDK once (async, cached); a failure is not cached. */
export function preloadFirebaseSdk() {
  sdkPromise ??= Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
  ]).catch((error) => {
    // Not cached: a manual retry downloads again.
    sdkPromise = null;
    throw error;
  });
  return sdkPromise;
}

export async function loadFirebase(options, { emulatorUrl } = {}) {
  const [{ getApp, getApps, initializeApp }, authSdk] =
    await preloadFirebaseSdk();
  const {
    EmailAuthProvider,
    GoogleAuthProvider,
    connectAuthEmulator,
    createUserWithEmailAndPassword,
    getAuth,
    linkWithCredential,
    linkWithPopup,
    onAuthStateChanged,
    reauthenticateWithCredential,
    reauthenticateWithPopup,
    reload,
    sendEmailVerification,
    sendPasswordResetEmail,
    signInWithCredential,
    signInWithEmailAndPassword,
    signInWithPopup,
    signOut,
    updatePassword,
    verifyBeforeUpdateEmail,
  } = authSdk;

  // One app per page, even if this module is evaluated again (HMR).
  const app = getApps().length ? getApp() : initializeApp(options);
  const auth = getAuth(app);
  // Local runs and browser tests only (see FIREBASE_AUTH_EMULATOR_URL).
  if (emulatorUrl && !auth.emulatorConfig) {
    connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
  }
  // Firebase emails and the Google popup in French.
  auth.languageCode = 'fr';

  const google = () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return provider;
  };

  return {
    currentUser: () => auth.currentUser,
    authStateReady: () => auth.authStateReady(),
    onAuthStateChanged: (callback) => onAuthStateChanged(auth, callback),
    signOut: () => signOut(auth),
    linkWithEmail: (user, email, password) =>
      linkWithCredential(user, EmailAuthProvider.credential(email, password)),
    signInWithEmail: (email, password) =>
      signInWithEmailAndPassword(auth, email, password),
    createUserWithEmail: (email, password) =>
      createUserWithEmailAndPassword(auth, email, password),
    linkWithGoogle: (user) => linkWithPopup(user, google()),
    signInWithGoogle: () => signInWithPopup(auth, google()),
    credentialFromError: (error) =>
      GoogleAuthProvider.credentialFromError(error),
    signInWithCredential: (credential) =>
      signInWithCredential(auth, credential),
    sendEmailVerification: (user) => sendEmailVerification(user),
    sendPasswordResetEmail: (email) => sendPasswordResetEmail(auth, email),
    reloadUser: (user) => reload(user),
    verifyBeforeUpdateEmail: (user, email) =>
      verifyBeforeUpdateEmail(user, email),
    updatePassword: (user, password) => updatePassword(user, password),
    reauthenticateWithPassword: (user, password) =>
      reauthenticateWithCredential(
        user,
        EmailAuthProvider.credential(user.email, password)
      ),
    reauthenticateWithGoogle: (user) => reauthenticateWithPopup(user, google()),
  };
}

import {
  ActionCodeSettings,
  GoogleAuthProvider,
  User,
  applyActionCode,
  browserLocalPersistence,
  browserSessionPersistence,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  verifyPasswordResetCode,
} from 'firebase/auth';
import { auth } from './firebase';
import {
  UserProfile,
  createUserProfile,
  getUserProfile,
  syncVerifiedUserProfile,
} from './userService';
import { WelcomeEmailResponse, triggerWelcomeEmail } from './emailService';

export function getAppBaseUrl(): string {
  const configured = import.meta.env.VITE_APP_URL;
  if (configured && configured.trim().length > 0) {
    return configured.replace(/\/$/, '');
  }
  return window.location.origin;
}

export function getVerificationActionSettings(): ActionCodeSettings {
  return {
    url: `${getAppBaseUrl()}/auth/action`,
    handleCodeInApp: true,
  };
}

export function getPasswordResetActionSettings(): ActionCodeSettings {
  return {
    url: `${getAppBaseUrl()}/login`,
    handleCodeInApp: false,
  };
}

export function mapFirebaseAuthError(error: unknown): string {
  const err = error as { code?: string; message?: string };
  const code = err?.code || '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/user-not-found':
      return 'No account was found with that email address.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'The email or password you entered is incorrect.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please log in instead.';
    case 'auth/weak-password':
      return 'Please choose a stronger password with at least 8 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again.';
    case 'auth/network-request-failed':
      return 'Network error detected. Please check your internet connection and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was cancelled before completing.';
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by your browser. Please allow pop-ups for this site and try again.';
    case 'auth/expired-action-code':
      return 'This link has expired. Please request a fresh verification or reset email.';
    case 'auth/invalid-action-code':
      return 'This link is invalid or has already been used.';
    case 'auth/requires-recent-login':
      return 'For security, please sign in again to complete this action.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Authentication yet. Add this site domain under Firebase Console -> Authentication -> Settings -> Authorized domains.';
    case 'auth/unauthorized-continue-uri':
    case 'auth/invalid-continue-uri':
      return 'This site URL is not yet added to Firebase Authorized domains for email redirects.';
    default:
      return err?.message || 'Authentication failed. Please try again.';
  }
}

async function sendVerificationEmailSafely(user: User): Promise<void> {
  try {
    await sendEmailVerification(user, getVerificationActionSettings());
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (
      code === 'auth/unauthorized-continue-uri' ||
      code === 'auth/invalid-continue-uri' ||
      code === 'auth/missing-continue-uri'
    ) {
      console.warn(
        'Custom verification continue URI is not authorized in Firebase Console yet; falling back to default Firebase verification link.'
      );
      await sendEmailVerification(user);
      return;
    }
    throw error;
  }
}

export async function registerWithEmail(input: {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
}): Promise<{ user: User; profile: UserProfile }> {
  const credential = await createUserWithEmailAndPassword(
    auth,
    input.email.trim(),
    input.password
  );
  const user = credential.user;

  await updateProfile(user, { displayName: input.fullName.trim() });

  const profile = await createUserProfile({
    uid: user.uid,
    fullName: input.fullName.trim(),
    email: user.email || input.email.trim(),
    phone: input.phone?.trim() || '',
    emailVerified: false,
  });

  await sendVerificationEmailSafely(user);

  return { user, profile };
}

export async function loginWithEmail(input: {
  email: string;
  password: string;
  rememberMe: boolean;
}): Promise<{ user: User; profile: UserProfile | null; emailVerified: boolean }> {
  await setPersistence(
    auth,
    input.rememberMe ? browserLocalPersistence : browserSessionPersistence
  );

  const credential = await signInWithEmailAndPassword(
    auth,
    input.email.trim(),
    input.password
  );
  await credential.user.reload();
  const refreshedUser = auth.currentUser || credential.user;

  let profile = await getUserProfile(refreshedUser.uid);
  if (!profile) {
    if (refreshedUser.emailVerified) {
      await refreshedUser.getIdToken(true);
    }
    profile = await createUserProfile({
      uid: refreshedUser.uid,
      fullName: refreshedUser.displayName || 'YatraNest Traveller',
      email: refreshedUser.email || input.email.trim(),
      phone: refreshedUser.phoneNumber || '',
      emailVerified: refreshedUser.emailVerified,
    });
  } else if (refreshedUser.emailVerified && !profile.emailVerified) {
    await refreshedUser.getIdToken(true);
    await syncVerifiedUserProfile(refreshedUser.uid);
    profile = await getUserProfile(refreshedUser.uid);
  }

  return {
    user: refreshedUser,
    profile,
    emailVerified: refreshedUser.emailVerified,
  };
}

export async function signInWithGoogle(): Promise<{
  user: User;
  profile: UserProfile | null;
  welcomeEmailResult?: WelcomeEmailResponse;
}> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  const credential = await signInWithPopup(auth, provider);
  await credential.user.reload();
  const user = auth.currentUser || credential.user;

  let profile = await getUserProfile(user.uid);
  if (!profile) {
    await user.getIdToken(true);
    profile = await createUserProfile({
      uid: user.uid,
      fullName: user.displayName || 'YatraNest Traveller',
      email: user.email || '',
      phone: user.phoneNumber || '',
      emailVerified: Boolean(user.emailVerified),
    });
  } else if (user.emailVerified && !profile.emailVerified) {
    await user.getIdToken(true);
    await syncVerifiedUserProfile(user.uid);
    profile = await getUserProfile(user.uid);
  }

  let welcomeEmailResult: WelcomeEmailResponse | undefined;
  if (user.emailVerified && profile?.welcomeEmailStatus !== 'sent') {
    welcomeEmailResult = await triggerWelcomeEmail();
  }

  return { user, profile, welcomeEmailResult };
}

export async function resendVerification(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('No active session found. Please log in again.');
  }
  await sendVerificationEmailSafely(auth.currentUser);
}

export async function checkEmailVerificationStatus(): Promise<{
  verified: boolean;
  welcomeEmailResult?: WelcomeEmailResponse;
}> {
  if (!auth.currentUser) {
    throw new Error('No active session found. Please log in again.');
  }
  await auth.currentUser.reload();
  const refreshed = auth.currentUser;

  if (!refreshed.emailVerified) {
    return { verified: false };
  }

  await refreshed.getIdToken(true);
  await syncVerifiedUserProfile(refreshed.uid);
  const profile = await getUserProfile(refreshed.uid);

  let welcomeEmailResult: WelcomeEmailResponse | undefined;
  if (profile?.welcomeEmailStatus !== 'sent') {
    welcomeEmailResult = await triggerWelcomeEmail();
  }

  return { verified: true, welcomeEmailResult };
}

export async function handleEmailVerificationActionCode(oobCode: string): Promise<{
  applied: boolean;
  welcomeEmailResult?: WelcomeEmailResponse;
}> {
  await applyActionCode(auth, oobCode);

  if (auth.currentUser) {
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    if (auth.currentUser.emailVerified) {
      await syncVerifiedUserProfile(auth.currentUser.uid);
      const profile = await getUserProfile(auth.currentUser.uid);
      if (profile?.welcomeEmailStatus !== 'sent') {
        const welcomeEmailResult = await triggerWelcomeEmail();
        return { applied: true, welcomeEmailResult };
      }
    }
  }

  return { applied: true };
}

export async function requestPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim(), getPasswordResetActionSettings());
}

export async function validateResetCode(oobCode: string): Promise<string> {
  return verifyPasswordResetCode(auth, oobCode);
}

export async function completePasswordReset(
  oobCode: string,
  newPassword: string
): Promise<void> {
  await confirmPasswordReset(auth, oobCode, newPassword);
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

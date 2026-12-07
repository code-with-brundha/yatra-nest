import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { auth } from '../services/firebase';
import {
  UserProfile,
  UserRole,
  createUserProfile,
  getUserProfile,
  syncVerifiedUserProfile,
} from '../services/userService';
import { logoutUser } from '../services/authService';
import {
  WelcomeEmailResponse,
  hasLocalWelcomeEmailSent,
  triggerWelcomeEmail,
} from '../services/emailService';

export interface AuthContextValue {
  currentUser: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  isAuthenticated: boolean;
  isEmailVerified: boolean;
  role: UserRole | null;
  welcomeEmailFeedback: WelcomeEmailResponse | null;
  clearWelcomeEmailFeedback: () => void;
  setWelcomeEmailFeedback: (res: WelcomeEmailResponse | null) => void;
  refreshAuthAndProfile: () => Promise<UserProfile | null>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [welcomeEmailFeedback, setWelcomeEmailFeedback] =
    useState<WelcomeEmailResponse | null>(null);

  const welcomeAttemptedForUid = useRef<Set<string>>(new Set());

  const loadUserProfileSafely = useCallback(async (user: User): Promise<UserProfile | null> => {
    try {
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

      setUserProfile(profile);

      // One-time welcome email trigger if verified and not yet sent
      if (
        user.emailVerified &&
        profile &&
        profile.welcomeEmailStatus !== 'sent' &&
        !hasLocalWelcomeEmailSent(user.uid) &&
        !welcomeAttemptedForUid.current.has(user.uid)
      ) {
        welcomeAttemptedForUid.current.add(user.uid);
        const res = await triggerWelcomeEmail();
        setWelcomeEmailFeedback(res);
        if (res.delivered || res.alreadySent) {
          const updated = await getUserProfile(user.uid);
          if (updated) setUserProfile(updated);
          return updated;
        }
      }

      return profile;
    } catch (error) {
      console.error('Failed to load user profile:', error);
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) {
        setUserProfile(null);
        setWelcomeEmailFeedback(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      await loadUserProfileSafely(user);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [loadUserProfileSafely]);

  const refreshAuthAndProfile = useCallback(async (): Promise<UserProfile | null> => {
    if (!auth.currentUser) {
      setCurrentUser(null);
      setUserProfile(null);
      return null;
    }
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    setCurrentUser(refreshed);
    return loadUserProfileSafely(refreshed);
  }, [loadUserProfileSafely]);

  const logout = useCallback(async () => {
    await logoutUser();
    setCurrentUser(null);
    setUserProfile(null);
    setWelcomeEmailFeedback(null);
  }, []);

  const clearWelcomeEmailFeedback = useCallback(() => {
    setWelcomeEmailFeedback(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      currentUser,
      userProfile,
      loading,
      isAuthenticated: Boolean(currentUser),
      isEmailVerified: Boolean(currentUser?.emailVerified),
      role: userProfile?.role || null,
      welcomeEmailFeedback,
      clearWelcomeEmailFeedback,
      setWelcomeEmailFeedback,
      refreshAuthAndProfile,
      logout,
    }),
    [
      currentUser,
      userProfile,
      loading,
      welcomeEmailFeedback,
      clearWelcomeEmailFeedback,
      refreshAuthAndProfile,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

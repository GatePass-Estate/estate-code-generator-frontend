import { prefetchEstateRequireKyc } from '@/src/features/auth/hooks/useEstateRequireKyc';
import { AppState, Platform } from 'react-native';
import { fetchMe, disableBiometricLogin } from '@/src/features/auth/services/auth';
import { prefetchEstateEntitlements } from '@/src/features/billing/services/entitlements';
import { clearQueryCache } from '@/src/shared/services/api/queryClient';
import { clearCheckoutAttempts } from '@/src/features/billing/utils/checkoutAttempts';
import {
  broadcastLogout,
  clearAuthState,
  getAuthState,
  getCachedUser,
  getPostAuthRedirectRoute,
  getSelectedInstitution,
  initAuthSync,
  storeCachedUser,
} from '@/src/features/auth/services/authPersistence';
import { setUnauthorizedHandler } from '@/src/features/auth/services/session';
import type { SignOutReason } from '@/src/features/auth/services/signOutReason';
import { invalidateLocalBiometricSession } from '@/src/features/auth/services/biometricAuth';
import {
  adoptStoredSession,
  getValidAccessToken,
  revokeCurrentSession,
} from '@/src/features/auth/services/authRefresh';
import { useAuthStore } from '@/src/features/auth/store/authStore';
import { useProfileDocumentsStore } from '@/src/features/profile/store/profileDocumentsStore';
import { useUserStore } from '@/src/store/userStore';
import {
  useContactAdminNoticeStore,
  useUpgradePromptStore,
} from '@/src/features/billing/hooks/usePlan';
import { resetBroadcastPopupSuppression } from '@/src/features/notifications/components/BroadcastPopupHost';
import { useNotificationStore } from '@/src/features/notifications/store/notificationStore';
import { unregisterForPushNotifications } from '@/src/features/notifications/services/pushNotifications';
import { AuthContextType } from '@/src/features/auth/types/auth';
import { User } from '@/src/features/users/types/user';
import { shouldKeepSessionOffline } from '@/src/features/auth/utils/offlineSession';
import { usePathname, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { UserRolesType } from '@/src/shared/types/general';

const AuthContext = createContext<AuthContextType>({
  isReady: false,
  resetKey: 0,
  signIn: async () => {},
  signOut: async () => {},
});

const PUBLIC_AUTH_ROUTES = [
  '/activate',
  '/auth/set-password',
  '/auth/email-activation-status',
  '/auth/institution',
  '/auth/login',
  '/auth/two-factor',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/tos',
  '/auth/data-protection-policy',
  '/auth/web-portal',
  // Self-registration links open the form without a session.
  '/register',
  // Paystack's return page after checkout (opened outside the signed-in app).
  '/payment/callback',
];

/** Web is email-link only: activation + password reset (and the portal fallback). */
const WEB_EMAIL_FLOW_ROUTES = [
  '/activate',
  '/auth/set-password',
  '/auth/email-activation-status',
  '/auth/reset-password',
  '/auth/forgot-password',
  '/auth/web-portal',
  '/register',
];

/** Prefetch documents, profile photo and plan entitlements without blocking navigation. */
function prefetchUserData(user: User) {
  prefetchEstateEntitlements(user.estate_id);
  prefetchEstateRequireKyc(user.role);

  const userId = user.user_id || user.id;
  if (userId) void useProfileDocumentsStore.getState().syncDocuments(userId);
}

async function clearUserData() {
  useUserStore.getState().clearUser();
  useProfileDocumentsStore.getState().clear();
  useUpgradePromptStore.getState().reset();
  useContactAdminNoticeStore.getState().reset();
  // Every cached server response belongs to the account that is leaving (codes, visitors,
  // history, notifications, billing...), not only the entitlement/billing/users queries.
  clearQueryCache();
  await clearCheckoutAttempts();
}

function matchesWebEmailFlowRoute(path: string): boolean {
  return WEB_EMAIL_FLOW_ROUTES.some((r) => path === r || path.startsWith(`${r}/`));
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const router = useRouter();
  const pathname = usePathname();
  const isProcessingRef = useRef(false);

  // Keep locking after bootstrap — direct URLs like /auth/institution must not stay open on web.
  useEffect(() => {
    if (Platform.OS !== 'web' || !isReady) return;
    const path = (typeof window !== 'undefined' ? window.location?.pathname : '') || pathname || '';
    if (!path || path === '/' || matchesWebEmailFlowRoute(path)) {
      if (path === '/' || path === '') {
        router.replace('/auth/web-portal');
      }
      return;
    }
    router.replace('/auth/web-portal');
  }, [isReady, pathname, router]);

  const handleCrossTabLogout = useCallback(async () => {
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;

    try {
      await invalidateLocalBiometricSession();
      await clearUserData();
      useAuthStore.getState().clearAuth();
      resetBroadcastPopupSuppression();
      useNotificationStore.getState().clear();
      const institution = await getSelectedInstitution();
      router.replace(
        Platform.OS === 'web' ? '/auth/web-portal' : getPostAuthRedirectRoute(institution)
      );
    } finally {
      isProcessingRef.current = false;
    }
  }, [router]);

  const performSignOut = useCallback(
    /** `signedOutBecause`: the server refused the session, so the login screen explains why. */
    async (options?: { signedOutBecause?: SignOutReason }) => {
      setIsReady(false);
      // Done first, while the access token is still valid.
      await unregisterForPushNotifications();
      // Voluntary logout: unbind biometrics and clear the local fingerprint binding so
      // Face ID does not show on the login screen. Preference stays on so the next
      // password login silently re-issues a token.
      // Idle / timeout (`signedOutBecause`): keep local biometrics — the server session
      // is usually still alive, so they can unlock with fingerprint instead of password.
      const signedOutBecause = options?.signedOutBecause;
      if (!signedOutBecause) {
        try {
          const accessToken = await getValidAccessToken();
          if (accessToken) await disableBiometricLogin(accessToken);
        } catch {
          // Best-effort: logout should continue even if disable fails.
        }
        await invalidateLocalBiometricSession();
        await revokeCurrentSession();
      } else if (signedOutBecause === 'ended') {
        // Session was revoked remotely — local biometric token is no longer valid.
        await invalidateLocalBiometricSession();
      }
      await clearUserData();
      useAuthStore.getState().clearAuth();
      resetBroadcastPopupSuppression();
      useNotificationStore.getState().clear();
      await clearAuthState();
      broadcastLogout();
      // Force full component reset by incrementing key
      setResetKey((prev) => prev + 1);
      const institution = await getSelectedInstitution();
      // Web is email-link only — never send the browser to institution / full login shell.
      const target =
        Platform.OS === 'web' ? '/auth/web-portal' : getPostAuthRedirectRoute(institution);

      if (options?.signedOutBecause && target === '/auth/login') {
        router.replace({ pathname: target, params: { signed_out: options.signedOutBecause } });
      } else {
        router.replace(target);
      }
      // Signed out is a known auth state. Nothing else sets this back: loadAuthState only runs
      // once per app start, so leaving it false would keep the root on LoadingTransition.
      setIsReady(true);
    },
    [router]
  );

  // When the server refuses the session (inactivity, end of its lifetime, or ended), the API
  // layer reports it here with the reason, and we sign out with a login-screen notice that says
  // which, rather than leaving every request failing.
  useEffect(() => {
    setUnauthorizedHandler((reason) => {
      void performSignOut({ signedOutBecause: reason });
    });
    return () => setUnauthorizedHandler(null);
  }, [performSignOut]);

  // Coming back to the foreground after a while: refresh before the first request needs it,
  // while the refresh token may still be valid. No-op when signed out or not near expiry.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void getValidAccessToken();
    });
    return () => subscription.remove();
  }, []);

  const routeForUser = useCallback(
    (user: User) => {
      if (Platform.OS === 'web') {
        router.replace('/auth/web-portal');
        return;
      }
      if (['root', 'primary_admin', 'admin', 'resident'].includes(user.role!)) {
        router.replace('/user');
      } else if (user.role === 'security') {
        router.replace('/security');
      }
    },
    [router]
  );

  const signIn = useCallback(async (userData: User) => {
    useUserStore.setState({ ...userData });
    void storeCachedUser(userData);
    setIsReady(true);
    prefetchUserData(userData);
  }, []);

  const signOut = useCallback(async () => {
    await performSignOut();
  }, [performSignOut]);

  const handleCrossTabLogin = useCallback(
    async (role: UserRolesType) => {
      if (isProcessingRef.current) return;
      isProcessingRef.current = true;

      try {
        // Bearer stays in shared storage; the channel only announces that a login happened.
        const stored = await getAuthState();
        if (!stored?.access_token) {
          await performSignOut();
          return;
        }
        // Another tab signed in, possibly as a different account: nothing cached here is theirs.
        clearQueryCache();
        adoptStoredSession({ ...stored, role: role ?? stored.role });

        const myProfile = (await fetchMe(stored.access_token)) as User;

        if (myProfile && myProfile.status) {
          useUserStore.setState({ ...myProfile });
          useAuthStore.setState({ role: myProfile.role });
          void storeCachedUser(myProfile);
          prefetchUserData(myProfile);
          try {
            routeForUser(myProfile);
          } catch {}
          setIsReady(true);
        }
      } catch {
        await performSignOut();
      } finally {
        isProcessingRef.current = false;
      }
    },
    [performSignOut, routeForUser]
  );

  const hasLoadedAuth = useRef(false);
  // Pathname only matters for the one-shot bootstrap; keep it out of effect deps so
  // navigation does not re-run loadAuthState or churn the provider (PERF-06).
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  useEffect(() => {
    let cleanupSync: (() => void) | undefined;

    const matchesRoutes = (routes: string[], currentPath: string, initialURL: string | null) =>
      routes.some(
        (r) =>
          currentPath === r || currentPath.startsWith(r) || (initialURL && initialURL.includes(r))
      );

    const isPublicRoute = (currentPath: string, initialURL: string | null) =>
      matchesRoutes(PUBLIC_AUTH_ROUTES, currentPath, initialURL);

    const isWebEmailFlowRoute = (currentPath: string, initialURL: string | null) =>
      matchesRoutes(WEB_EMAIL_FLOW_ROUTES, currentPath, initialURL);

    const hydrateProfile = (profile: User) => {
      useUserStore.setState({ ...profile });
      useAuthStore.setState({ role: profile.role });
      void storeCachedUser(profile);
      prefetchUserData(profile);
    };

    const enterWithProfile = (profile: User) => {
      hydrateProfile(profile);
      try {
        routeForUser(profile);
      } catch {}
      setIsReady(true);
    };

    const loadAuthState = async () => {
      if (hasLoadedAuth.current) return;
      hasLoadedAuth.current = true;

      try {
        const initialURL = await Linking.getInitialURL();
        const currentPath =
          Platform.OS === 'web'
            ? typeof window !== 'undefined'
              ? window.location?.pathname || ''
              : pathnameRef.current || ''
            : pathnameRef.current;
        const localData = await getAuthState();
        const onWebEmailFlow =
          Platform.OS === 'web' && isWebEmailFlowRoute(currentPath, initialURL);

        if (localData?.access_token) {
          adoptStoredSession(localData);

          try {
            // An expired access token is refreshed first when a refresh token was stored. If
            // that fails offline the stored session is kept, and fetchMe decides as before.
            const token = (await getValidAccessToken()) ?? localData.access_token;
            const myProfile = (await fetchMe(token)) as User;

            if (myProfile?.status) {
              // Email activation / reset must not be stolen by a restored session on web.
              if (onWebEmailFlow) {
                hydrateProfile(myProfile);
                setIsReady(true);
                return;
              }
              // Web is email-link only — do not open the signed-in app shell in the browser.
              if (Platform.OS === 'web') {
                hydrateProfile(myProfile);
                try {
                  router.replace('/auth/web-portal');
                } catch {}
                setIsReady(true);
                return;
              }
              enterWithProfile(myProfile);
              return;
            }
          } catch (error) {
            // STB-05: no network / server blip must not dump a valid session onto login.
            if (shouldKeepSessionOffline(error)) {
              const cached = await getCachedUser();
              if (cached?.status) {
                if (onWebEmailFlow) {
                  hydrateProfile(cached);
                  setIsReady(true);
                  return;
                }
                if (Platform.OS === 'web') {
                  hydrateProfile(cached);
                  try {
                    router.replace('/auth/web-portal');
                  } catch {}
                  setIsReady(true);
                  return;
                }
                enterWithProfile(cached);
                return;
              }
              if (localData.role) {
                if (Platform.OS === 'web') {
                  try {
                    router.replace(
                      onWebEmailFlow ? currentPath || '/auth/web-portal' : '/auth/web-portal'
                    );
                  } catch {}
                  setIsReady(true);
                  return;
                }
                try {
                  if (['root', 'primary_admin', 'admin', 'resident'].includes(localData.role)) {
                    router.replace('/user');
                  } else if (localData.role === 'security') {
                    router.replace('/security');
                  }
                } catch {}
                setIsReady(true);
                return;
              }
            }
          }
        }

        if (Platform.OS === 'web') {
          if (!onWebEmailFlow) {
            try {
              router.replace('/auth/web-portal');
            } catch {}
          }
        } else if (!isPublicRoute(currentPath, initialURL)) {
          const institution = await getSelectedInstitution();
          try {
            router.replace(getPostAuthRedirectRoute(institution));
          } catch {}
        }
      } catch {
      } finally {
        // After any queued replace above, reveal the stack (starts on index loader).
        setIsReady(true);
      }
    };

    loadAuthState();

    cleanupSync = initAuthSync({
      onLogin: handleCrossTabLogin,
      onLogout: handleCrossTabLogout,
    });

    return () => {
      cleanupSync?.();
    };
  }, [handleCrossTabLogin, handleCrossTabLogout, router, routeForUser]);

  const authValue = useMemo(
    () => ({ isReady, resetKey, signIn, signOut }),
    [isReady, resetKey, signIn, signOut]
  );

  return <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

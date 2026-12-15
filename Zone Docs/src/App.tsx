import { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './firebase';
import { DocsSessionUser, CaptainSignOutReason, UserRole } from './types';

const VALID_SIGN_OUT_REASONS: ReadonlySet<CaptainSignOutReason> = new Set([
  'manual',
  'displaced',
  'expired',
  'blocked'
]);
import { LoginGate, isAuthorizedCompanyEmail, isSuperAdminEmail } from './components/LoginGate';
import { ChannelWorkspace } from './components/ChannelWorkspace';
import { PrivacyPolicyPage, TermsOfServicePage } from './components/LegalPages';

export function resolveSiteRole(hostname?: string, pathname?: string): UserRole {
  const host = (hostname ?? window.location.hostname).toLowerCase();
  const path = (pathname ?? window.location.pathname).toLowerCase();

  if (host.includes('docs-admin') || host.startsWith('admin.')) {
    return 'admin';
  }
  if (host.includes('docs-agent') || host.startsWith('agent.')) {
    return 'agent';
  }
  if (host.includes('docs-captain') || host === 'allydocs.silenvault.com') {
    return 'captain';
  }

  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') {
    if (path === '/admin' || path.startsWith('/admin/')) {
      return 'admin';
    }
    if (path === '/exec' || path.startsWith('/exec/')) {
      return 'agent';
    }
  }

  return 'captain';
}

export default function App() {
  const [sessionUser, setSessionUser] = useState<DocsSessionUser | null>(null);
  const [signOutReason, setSignOutReason] = useState<CaptainSignOutReason | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  const siteRole = resolveSiteRole();
  const currentPath = window.location.pathname.toLowerCase();

  if (currentPath === '/privacy') {
    return <PrivacyPolicyPage />;
  }
  if (currentPath === '/terms') {
    return <TermsOfServicePage />;
  }

  useEffect(() => {
    const titles: Record<UserRole, string> = {
      captain: 'AllyDocs — Captain Document Upload',
      agent: 'Executive Desk — Document Channels',
      admin: 'Admin Oversight — Zone Docs'
    };
    document.title = titles[sessionUser?.role ?? siteRole];
  }, [sessionUser?.role, siteRole]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setSessionUser((prev) => (prev?.role === 'captain' ? prev : null));
        setIsCheckingAuth(false);
        return;
      }

      if (fbUser.isAnonymous) {
        setIsCheckingAuth(false);
        return;
      }

      if (siteRole === 'captain') {
        await signOut(auth);
        setSessionUser((prev) => (prev?.role === 'captain' ? prev : null));
        setIsCheckingAuth(false);
        return;
      }

      const email = fbUser.email?.toLowerCase().trim() ?? '';

      if (siteRole === 'admin') {
        if (isSuperAdminEmail(email)) {
          setSessionUser({
            uid: fbUser.uid,
            role: 'admin',
            displayName: fbUser.displayName || email.split('@')[0] || 'Admin',
            email
          });
        } else {
          await signOut(auth);
          setSessionUser(null);
        }
        setIsCheckingAuth(false);
        return;
      }

      if (siteRole === 'agent') {
        if (await isAuthorizedCompanyEmail(email)) {
          setSessionUser({
            uid: fbUser.uid,
            role: 'agent',
            displayName: fbUser.displayName || email.split('@')[0] || 'Executive',
            email
          });
        } else {
          await signOut(auth);
          setSessionUser(null);
        }
        setIsCheckingAuth(false);
        return;
      }

      await signOut(auth);
      setSessionUser(null);
      setIsCheckingAuth(false);
    });

    return () => unsub();
  }, [siteRole]);

  const handleAuthenticated = useCallback((user: DocsSessionUser) => {
    setSignOutReason(null);
    setSessionUser(user);
  }, []);

  const handleClearSignOutReason = useCallback(() => {
    setSignOutReason(null);
  }, []);

  const handleSignOut = useCallback(async (reason?: CaptainSignOutReason) => {
    const validReason =
      typeof reason === 'string' && VALID_SIGN_OUT_REASONS.has(reason) ? reason : undefined;
    setSignOutReason(validReason && validReason !== 'manual' ? validReason : null);
    setSessionUser(null);
    try {
      await signOut(auth);
    } catch {
      // Captain phone sessions or already-signed-out state need no extra action
    }
  }, []);

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-xs font-bold text-slate-700 select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        <div className="w-8 h-8 rounded-full border-4 border-amber-200 border-t-[#F9C80E] animate-spin" />
        <span>Loading Zone Docs...</span>
      </div>
    );
  }

  if (!sessionUser) {
    return (
      <LoginGate
        initialRole={siteRole}
        lockedRole={siteRole}
        signOutReason={siteRole === 'captain' ? signOutReason : null}
        onClearSignOutReason={handleClearSignOutReason}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return <ChannelWorkspace user={sessionUser} onSignOut={handleSignOut} />;
}

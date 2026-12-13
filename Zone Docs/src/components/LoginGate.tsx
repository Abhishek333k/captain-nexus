import React, { useState } from 'react';
import { GoogleAuthProvider, signInWithPopup, signInWithRedirect } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, orderBy, query, updateDoc, where } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { DocsSessionUser, UserRole } from '../types';
import { isCaptainPhoneBlocked } from '../utils/blocklist';
import { normalizeCaptainPhone, sanitizePhoneInput } from '../utils/phone';

interface LoginGateProps {
  role?: UserRole;
  initialRole?: UserRole;
  lockedRole?: UserRole | null;
  onAuthenticated: (user: DocsSessionUser) => void;
}

const ALLOWED_AGENT_DOMAINS = ['@ally.rapido.bike', '@silenvault.com'];
const SUPER_ADMIN_EMAILS = ['mabhishekramesh1@gmail.com'];

function formatLoginError(err: unknown, fallback: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  if (code === 'permission-denied' || code.endsWith('/permission-denied')) {
    return 'Access is restricted for this request. Please contact support.';
  }
  if (err instanceof Error && err.message) {
    const lower = err.message.toLowerCase();
    if (lower.includes('permission') || lower.includes('firestore') || lower.includes('firebase')) {
      return fallback;
    }
    return err.message;
  }
  return fallback;
}

export async function isAuthorizedCompanyEmail(email: string): Promise<boolean> {
  const clean = email.toLowerCase().trim();
  try {
    const blocked = await getDoc(doc(db, 'doc_agent_blocklist', clean));
    if (blocked.exists() && blocked.data()?.active !== false) return false;
  } catch { /* Continue check */ }
  if (SUPER_ADMIN_EMAILS.includes(clean)) return true;
  if (ALLOWED_AGENT_DOMAINS.some((d) => clean.endsWith(d))) return true;
  try {
    const snap = await getDoc(doc(db, 'doc_agent_allowlist', clean));
    return snap.exists() && snap.data()?.active !== false;
  } catch { return false; }
}

export function isSuperAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const clean = email.toLowerCase().trim();
  return SUPER_ADMIN_EMAILS.includes(clean) || clean.endsWith('@silenvault.com');
}

export const LoginGate: React.FC<LoginGateProps> = ({
  role,
  initialRole = 'captain',
  lockedRole = null,
  onAuthenticated
}) => {
  const activeRole: UserRole = role ?? lockedRole ?? initialRole ?? 'captain';
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleCaptainLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = normalizeCaptainPhone(phone);
    if (!digits) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const blockStatus = await isCaptainPhoneBlocked(digits);
      if (blockStatus.blocked) {
        setError('This mobile number is blocked from accessing Document Upload. Please contact support.');
        return;
      }

      const snap = await getDocs(
        query(collection(db, 'doc_channels'), where('captainPhone', '==', digits), orderBy('lastUpdatedAt', 'desc'), limit(10))
      );
      if (snap.empty) { setError('No upload room is open for this number yet. Please contact support.'); return; }
      const now = Date.now();
      const activeDocs = snap.docs.filter((d) => {
        const data = d.data();
        return data?.status === 'active' && !(typeof data?.expiresAt === 'number' && now >= data.expiresAt);
      });
      if (activeDocs.length === 0) {
        setError('This upload room has expired or closed. Please contact support to reopen it.');
        return;
      }
      const sessionToken = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}_${Math.random().toString(36).slice(2)}`;
      await Promise.all(activeDocs.map((d) => updateDoc(doc(db, 'doc_channels', d.id), { activeSessionToken: sessionToken })));
      const firstData = activeDocs[0]?.data();
      onAuthenticated({
        uid: `captain_${digits}`,
        role: 'captain',
        displayName: firstData?.captainName ?? `Captain ${digits.slice(-4)}`,
        phone: digits,
        sessionToken
      });
    } catch (err: unknown) {
      setError(formatLoginError(err, 'Unable to open upload room right now. Please contact support.'));
    } finally { setLoading(false); }
  };

  const handleGoogleLogin = async () => {
    if (activeRole !== 'agent' && activeRole !== 'admin') {
      return;
    }
    const targetRole: 'agent' | 'admin' = activeRole;
    setError(null);
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      let cred;
      try {
        cred = await signInWithPopup(auth, provider);
      } catch (popupErr: any) {
        if (popupErr?.code === 'auth/popup-blocked' || popupErr?.code === 'auth/cancelled-popup-request') {
          await signInWithRedirect(auth, provider);
          return;
        }
        throw popupErr;
      }
      const userEmail = cred.user.email?.toLowerCase().trim() ?? '';
      if (targetRole === 'agent' && !(await isAuthorizedCompanyEmail(userEmail))) {
        setError(`Access denied for ${userEmail}. Use your @ally.rapido.bike or authorized company Google account.`);
        return;
      }
      if (targetRole === 'admin' && !isSuperAdminEmail(userEmail)) {
        setError(`Access denied for ${userEmail}. Admin authorization required.`);
        return;
      }
      onAuthenticated({
        uid: cred.user.uid,
        role: targetRole,
        displayName: cred.user.displayName || userEmail.split('@')[0] || 'User',
        email: userEmail
      });
    } catch (err: unknown) {
      setError(formatLoginError(err, 'Google sign-in failed. Please try again.'));
    } finally { setLoading(false); }
  };

  const roleCopy = {
    admin: { badge: 'Rapido Admin', sub: 'Oversight Portal', title: 'Admin Sign In' },
    agent: { badge: 'Executive Desk', sub: 'Executive Portal', title: 'Executive Sign In' },
    captain: { badge: 'Rapido Captain', sub: 'Document Upload', title: 'Upload Your Documents' }
  }[activeRole];

  return (
    <div className="min-h-screen flex items-center justify-center p-4 select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] bg-slate-50 text-slate-900">
      <div className="w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border bg-white border-amber-300 shadow-amber-200/40">
        <div className="p-6 border-b bg-[#F9C80E] border-amber-400 text-slate-950 select-none">
          <div className="flex items-center gap-2.5 mb-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-950 text-[#F9C80E]">{roleCopy.badge}</span>
            <span className="text-[11px] font-semibold text-slate-900/80">{roleCopy.sub}</span>
          </div>
          <h1 className="text-xl font-black text-slate-950">{roleCopy.title}</h1>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl border text-xs font-medium bg-rose-50 border-rose-200 text-rose-800 select-text">
              {error}
            </div>
          )}
          {activeRole === 'captain' ? (
            <form onSubmit={handleCaptainLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 select-none">Registered Mobile Number</label>
                <input
                  type="tel" required maxLength={18} inputMode="numeric" placeholder="Enter 10-digit mobile number"
                  value={phone} onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
                  className="w-full bg-slate-50 border-2 border-slate-200 rounded-2xl px-4 py-3 text-base font-bold text-slate-900 placeholder-slate-400 focus:border-[#F9C80E] focus:bg-white focus:outline-none tracking-wide select-text"
                />
              </div>
              <p className="text-xs text-slate-500 leading-relaxed select-none">Enter your registered mobile number to upload your documents.</p>
              <button type="submit" disabled={loading} className="w-full py-3.5 rounded-2xl bg-[#F9C80E] hover:bg-amber-400 text-slate-950 font-black text-sm shadow-md shadow-amber-300/30 transition-all cursor-pointer disabled:opacity-50 select-none">
                {loading ? 'Connecting...' : 'Open Upload Room →'}
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-slate-600 select-none">
                {activeRole === 'agent'
                  ? 'Sign in with your authorized company Google account (@ally.rapido.bike) to manage Captain document channels.'
                  : 'Sign in with your authorized Admin Google account for global oversight.'}
              </p>
              <button
                type="button" disabled={loading} onClick={handleGoogleLogin}
                className="w-full py-3 rounded-xl text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 select-none bg-[#F9C80E] hover:bg-amber-400 text-slate-950 font-black shadow-sm"
              >{loading ? 'Signing In...' : 'Continue with Google'}</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

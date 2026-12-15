import React from 'react';

export const PrivacyPolicyPage: React.FC = () => (
  <div className="min-h-screen bg-slate-50 text-slate-900 py-10 px-4">
    <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <h1 className="text-xl font-black text-slate-950">AllyDocs — Privacy Policy</h1>
        <a href="/" className="text-xs font-bold text-amber-700 hover:underline">
          Back to Home
        </a>
      </div>
      <p className="text-xs text-slate-500">Last updated: December 2026</p>
      <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
        <h2 className="font-bold text-slate-950">1. Information We Collect</h2>
        <p>
          AllyDocs collects only the information required to complete a document verification session: your
          registered 10-digit mobile number, the verification documents you choose to upload (such as Driving
          Licence, Registration Certificate, PAN, Aadhaar, Permit, Fitness, Insurance, or Road Tax), and
          session timestamps.
        </p>
        <h2 className="font-bold text-slate-950">2. How We Use Information</h2>
        <p>
          Uploaded documents and messages are shared solely with the assigned support executive during your
          active 30-minute verification session to assist with account onboarding and document verification.
          We do not sell or share your personal data with third-party advertisers.
        </p>
        <h2 className="font-bold text-slate-950">3. Permissions</h2>
        <p>
          Camera and file/gallery access are requested only when you tap the attachment button to capture or
          select a document. No background location or background media access is used.
        </p>
        <h2 className="font-bold text-slate-950">4. Data Retention &amp; Contact</h2>
        <p>
          Verification sessions expire automatically after 30 minutes. For privacy questions or deletion
          requests, contact{' '}
          <a href="mailto:support@silenvault.com" className="text-amber-700 font-semibold underline">
            support@silenvault.com
          </a>
          .
        </p>
      </section>
    </div>
  </div>
);

export const TermsOfServicePage: React.FC = () => (
  <div className="min-h-screen bg-slate-50 text-slate-900 py-10 px-4">
    <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <h1 className="text-xl font-black text-slate-950">AllyDocs — Terms of Service</h1>
        <a href="/" className="text-xs font-bold text-amber-700 hover:underline">
          Back to Home
        </a>
      </div>
      <p className="text-xs text-slate-500">Last updated: December 2026</p>
      <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
        <p>
          By using AllyDocs, you agree to upload only authentic, valid documents belonging to you or your
          registered vehicle for verification purposes.
        </p>
        <p>
          Sessions are active for 30 minutes and may be closed or restricted if misused. For support, contact{' '}
          <a href="mailto:support@silenvault.com" className="text-amber-700 font-semibold underline">
            support@silenvault.com
          </a>
          .
        </p>
      </section>
    </div>
  </div>
);


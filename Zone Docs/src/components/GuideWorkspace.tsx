import React, { useState } from 'react';

interface MindMapLeaf {
  id: string;
  label: string;
  detail: string;
}

interface MindMapBranch {
  id: string;
  title: string;
  summary: string;
  children: MindMapLeaf[];
}

interface GuideTopic {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  externalLink?: { label: string; url: string };
  branches: MindMapBranch[];
}

const GUIDE_TOPICS: GuideTopic[] = [
  {
    id: 'dl-lifecycle',
    badge: 'DL Process',
    title: 'Driving Licence (DL) Lifecycle in India',
    subtitle: 'Click any stage branch to expand or collapse details.',
    branches: [
      {
        id: 'dl-p1',
        title: 'Stage 1: Learner’s Licence (LL)',
        summary: 'Form 2, Medical Fitness (1/1A) & Form 3',
        children: [
          { id: 'f2', label: 'Form 2 — Application', detail: 'Online application on Parivahan Sarathi with Aadhaar e-KYC or RTO slot booking.' },
          { id: 'f1', label: 'Form 1 & 1A — Medical Fitness', detail: 'Form 1 is self-declaration. Form 1A (doctor certificate) is mandatory for commercial/transport DL or age 40+.' },
          { id: 'f3', label: 'Form 3 — Learner’s Licence', detail: 'Issued after passing the road-signs & traffic rules test. Valid for 6 months.' }
        ]
      },
      {
        id: 'dl-p2',
        title: 'Stage 2: Waiting & Permanent DL Application',
        summary: '30–180 day window, Form 4 & Form 5B',
        children: [
          { id: 'wait', label: '30-to-180 Day Waiting Window', detail: 'Must hold a valid LL for at least 30 days (and within 180 days) before applying for permanent DL.' },
          { id: 'f4', label: 'Form 4 — Permanent DL Application', detail: 'Submit Form 4 on Sarathi, select vehicle class (MCWG, LMV, Transport/Cab), pay fee, and book test slot.' },
          { id: 'f5b', label: 'Form 5B — ADTC Test Exemption', detail: 'If trained at an Accredited Driver Training Centre (ADTC), Form 5B exempts the RTO practical test.' }
        ]
      },
      {
        id: 'dl-p3',
        title: 'Stage 3: Test, Issuance & Delivery',
        summary: 'Practical Test, Form 6/7 & DigiLocker/Post',
        children: [
          { id: 'test', label: 'Practical Driving Test', detail: 'RTO track test (8-track, H-track, reverse, gradient) for non-ADTC applicants.' },
          { id: 'f67', label: 'Form 6 & Form 7 — DL & Smart Card', detail: 'Form 6 is the official Driving Licence; Form 7 is the laminated/chip Smart Card.' },
          { id: 'eta', label: 'DigiLocker & Postal Dispatch ETAs', detail: 'DigiLocker/mParivahan updates in 24–72 hrs after approval. Physical Smart Card arrives via Speed Post in 7–21 working days.' }
        ]
      }
    ]
  },
  {
    id: 'rc-permit',
    badge: 'RC & Permit',
    title: 'RC, Commercial Permit & Fitness',
    subtitle: 'Click any branch to inspect verification rules.',
    branches: [
      {
        id: 'rc-b1',
        title: 'Registration Certificate (RC)',
        summary: 'Owner, Chassis/Engine & Status',
        children: [
          { id: 'rc1', label: 'Core RC Fields', detail: 'Verify RC number, owner name, last 5 digits of chassis/engine, fuel type, and active status.' },
          { id: 'rc2', label: 'Tax & PUC', detail: 'Check quarterly/lifetime road tax validity and Pollution Under Control (PUC) expiry.' }
        ]
      },
      {
        id: 'rc-b2',
        title: 'Permits & Fitness',
        summary: 'National Vahan vs TS State Permit',
        children: [
          { id: 'pm1', label: 'Vahan Online Permit (National)', detail: 'Fetches All-India / state cab & vehicle permits across India.' },
          { id: 'pm2', label: 'TS State Permit (Telangana)', detail: 'Use tgtransport.net Registration Validity Search when checking Telangana-only local permits.' },
          { id: 'pm3', label: 'Fitness (FC) & Insurance', detail: 'Commercial vehicles require an active Fitness Certificate and valid insurance.' }
        ]
      }
    ]
  },
  {
    id: 'photo-updates',
    badge: 'Photo & KYC',
    title: 'Aadhaar & DL Photo Update',
    subtitle: 'Step-by-step guidance for blurry or mismatched photos.',
    branches: [
      {
        id: 'ph-b1',
        title: 'Aadhaar Photo Update',
        summary: 'Offline Biometric Center Only',
        children: [
          { id: 'ph1', label: 'Visit Aadhaar Seva Kendra', detail: 'Cannot be done online. Visit nearest Aadhaar Seva Kendra / Post Office with original Aadhaar; live photo + biometric takes ~10 mins and updates in 7–15 days.' }
        ]
      },
      {
        id: 'ph-b2',
        title: 'DL Photo & Signature Update',
        summary: 'Parivahan Sarathi Online + RTO',
        children: [
          { id: 'ph2', label: 'Apply on Sarathi', detail: 'Parivahan Sarathi → "Change of Photo/Signature in DL" → upload new photo/signature → pay fee → visit RTO if biometric verification is required.' }
        ]
      }
    ]
  },
  {
    id: 'vehicle-class',
    badge: 'Class Upgrade',
    title: 'Vehicle Class Addition / Upgrade',
    subtitle: 'Adding LMV-TR / Transport / MCWG to an existing DL.',
    branches: [
      {
        id: 'vc-b1',
        title: 'Endorsement Flow',
        summary: 'New LL → 30-Day Wait → Form 4',
        children: [
          { id: 'vc1', label: '1. Apply for LL in New Class', detail: 'Apply on Sarathi for a Learner’s Licence in the additional class (e.g. LMV or Transport).' },
          { id: 'vc2', label: '2. 30-Day Wait + Form 4', detail: 'Wait 30 days after LL issue, then apply for Addition of Class (Form 4) and complete the driving test.' },
          { id: 'vc3', label: '3. Commercial / Transport Badge', detail: 'Requires Form 1A medical certificate and valid base licence per state RTO rules.' }
        ]
      }
    ]
  }
];

export const GuideWorkspace: React.FC<{ onBackToRooms: () => void }> = ({ onBackToRooms }) => {
  const [activeId, setActiveId] = useState<string>(GUIDE_TOPICS[0].id);
  const [openBranches, setOpenBranches] = useState<Record<string, boolean>>({
    'dl-p1': true,
    'rc-b1': true,
    'ph-b1': true,
    'vc-b1': true
  });

  const current = GUIDE_TOPICS.find((t) => t.id === activeId) ?? GUIDE_TOPICS[0];

  const toggleBranch = (branchId: string) => {
    setOpenBranches((prev) => ({ ...prev, [branchId]: !prev[branchId] }));
  };

  const setAllBranches = (open: boolean) => {
    const next: Record<string, boolean> = { ...openBranches };
    current.branches.forEach((b) => {
      next[b.id] = open;
    });
    setOpenBranches(next);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden">
      <div className="bg-white border-b border-slate-200 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 shrink-0 select-none overflow-x-auto">
        <div className="flex items-center gap-2 shrink-0">
          {GUIDE_TOPICS.map((topic) => (
            <button
              key={topic.id}
              type="button"
              onClick={() => setActiveId(topic.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap select-none ${
                activeId === topic.id
                  ? 'bg-[#0F172A] text-[#F9C80E]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              {topic.badge}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onBackToRooms}
          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors shrink-0 select-none"
        >
          Back to Room
        </button>
      </div>

      <div data-tour="tour-guide-content" className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
        <div className="w-full max-w-6xl mx-auto space-y-5">
          {/* Root Node */}
          <div
            data-tour="tour-guide-root"
            className="bg-white rounded-2xl border-2 border-[#F9C80E] shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F9C80E] text-[#0F172A] text-[10px] font-black uppercase tracking-wider select-none">
                {current.badge} Mind Map
              </span>
              <h2 className="text-lg font-black text-[#0F172A]">{current.title}</h2>
              <p className="text-xs text-slate-600">{current.subtitle}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                type="button"
                onClick={() => setAllBranches(true)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold cursor-pointer select-none"
              >
                Expand All
              </button>
              <button
                type="button"
                onClick={() => setAllBranches(false)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold cursor-pointer select-none"
              >
                Collapse All
              </button>
              {current.externalLink && (
                <a
                  href={current.externalLink.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-[#F9C80E] text-xs font-extrabold whitespace-nowrap select-none"
                >
                  {current.externalLink.label}
                </a>
              )}
            </div>
          </div>

          {/* Collapsible Flowchart Branches */}
          <div className="space-y-3 pl-3 sm:pl-6 border-l-2 border-amber-300">
            {current.branches.map((branch) => {
              const isOpen = !!openBranches[branch.id];
              return (
                <div key={branch.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="hidden sm:block absolute -left-6 top-5 w-6 h-0.5 bg-amber-300"
                  />
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleBranch(branch.id)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-amber-50/60 transition-colors cursor-pointer select-none"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-black text-[#0F172A]">{branch.title}</div>
                        <div className="text-xs text-slate-500">{branch.summary}</div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-black shrink-0">
                        {isOpen ? '−' : '+'}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="px-4 pb-4 pt-2 border-t border-slate-100 bg-slate-50/70">
                        <div className="pl-3 border-l-2 border-slate-300 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {branch.children.map((leaf) => (
                            <div
                              key={leaf.id}
                              className="rounded-xl border border-slate-200 bg-white p-3 space-y-1 shadow-sm"
                            >
                              <div className="text-xs font-black text-[#0F172A]">{leaf.label}</div>
                              <div className="text-xs text-slate-600 leading-relaxed">{leaf.detail}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default GuideWorkspace;

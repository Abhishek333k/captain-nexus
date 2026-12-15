import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { copyTextToClipboard } from '../utils/clipboard';
import { ImageMergerWorkspace } from './ImageMergerWorkspace';
import omniRcV7Bookmarklet from '../../tools/omni_rc_v7_bookmarklet.txt?raw';
import omniRcV4Bookmarklet from '../../tools/omni_rc_v4_bookmarklet.txt?raw';

export type ToolsTabId = 'merger' | 'daylight' | 'guide' | 'support' | 'scripts';

export interface ToolsWorkspaceProps {
  role: 'captain' | 'agent';
  onSendMergedToRoom?: (file: File) => Promise<void>;
  canSendToRoom?: boolean;
  isRoomSending?: boolean;
  onBackToRoom?: () => void;
  activeTool?: ToolsTabId | null;
  onActiveToolChange?: (tool: ToolsTabId | null) => void;
}

interface TabOption {
  id: ToolsTabId;
  label: string;
  description: string;
}

interface DocumentTip {
  title: string;
  summary: string;
  checklist: string[];
}

const CAPTAIN_TABS: readonly TabOption[] = [
  { id: 'merger', label: 'Image Merger', description: 'Combine Front + Back document photos into one clear file.' },
  { id: 'daylight', label: 'Daylight (in development)', description: 'Still in development. It might not work properly at all.' },
  { id: 'guide', label: 'Photo Guide', description: 'Tips for capturing sharp, glare-free DL, RC, PAN & Aadhaar photos.' },
  { id: 'support', label: 'Support & Info', description: 'Contact support@silenvault.com for upload room assistance.' }
];

const AGENT_TABS: readonly TabOption[] = [
  { id: 'merger', label: 'Image Merger', description: 'Combine Front + Back document photos into one clear file.' },
  { id: 'daylight', label: 'Daylight (in development)', description: 'Still in development. It might not work properly at all.' },
  { id: 'scripts', label: 'Quick Links & Scripts', description: 'Helpful call scripts and quick references for executives.' }
];

const DOCUMENT_PHOTO_TIPS: readonly DocumentTip[] = [
  {
    title: 'Driving Licence (DL)',
    summary: 'Capture both the front card and the back address/validity side clearly.',
    checklist: [
      'Place the card flat in bright, glare-free light.',
      'Ensure all 4 corners, licence number, and expiry date are sharp.',
      'Combine Front + Back into one file using Image Merger.'
    ]
  },
  {
    title: 'Registration Certificate (RC)',
    summary: 'Both sides of the RC card or the full paper certificate must be readable.',
    checklist: [
      'Avoid overhead flash glare on laminated smart cards.',
      'Keep vehicle number, chassis/engine details, and owner name legible.',
      'Use Image Merger if your RC has separate Front and Back photos.'
    ]
  },
  {
    title: 'PAN Card',
    summary: 'Single clear front-side photo showing the full card.',
    checklist: [
      'Confirm the 10-character PAN, name, and date of birth are in focus.',
      'Keep the background plain and show all 4 card edges.'
    ]
  },
  {
    title: 'Aadhaar Card',
    summary: 'Front and back sides showing name, address, and QR code clearly.',
    checklist: [
      'Do not crop out the edges or blur the text.',
      'Combine Front + Back together using Image Merger before uploading.'
    ]
  },
  {
    title: 'Permit, Fitness & Insurance',
    summary: 'Full-page view of each certificate with validity dates visible.',
    checklist: [
      'Hold your phone directly above the page so text lines stay straight.',
      'Make sure policy/certificate numbers and valid-upto dates are easy to read.',
      'Check the preview before sending so nothing is cut off.'
    ]
  }
];

const SUPPORT_EMAIL = 'support@silenvault.com';

export const ToolsWorkspace: React.FC<ToolsWorkspaceProps> = ({
  role,
  onSendMergedToRoom,
  canSendToRoom = false,
  isRoomSending = false,
  onBackToRoom,
  activeTool: controlledActiveTool,
  onActiveToolChange
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const handleCopy = async (key: string, text: string) => {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    }
  };
  const tabs = useMemo(
    () => (role === 'captain' ? CAPTAIN_TABS : AGENT_TABS),
    [role]
  );

  const [internalActiveTool, setInternalActiveTool] = useState<ToolsTabId | null>(null);
  const isControlled = controlledActiveTool !== undefined;
  const activeTool = isControlled ? controlledActiveTool : internalActiveTool;
  const setActiveTool = useCallback(
    (next: ToolsTabId | null) => {
      if (!isControlled) {
        setInternalActiveTool(next);
      }
      onActiveToolChange?.(next);
    },
    [isControlled, onActiveToolChange]
  );
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    if (activeTool !== null && !tabs.some((tab) => tab.id === activeTool)) {
      if (!isControlled) {
        setInternalActiveTool(null);
      }
      onActiveToolChange?.(null);
    }
  }, [tabs, activeTool, isControlled, onActiveToolChange]);

  const handleCopySupportEmail = async () => {
    const ok = await copyTextToClipboard(SUPPORT_EMAIL);
    if (ok) {
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 text-[#0F172A] overflow-hidden">
      {/* Top Bar with 1-Click Tab Switcher */}
      <div className="bg-white border-b border-slate-200 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 shrink-0 select-none overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTool(null)}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors select-none ${
              activeTool === null
                ? 'bg-[#F9C80E] text-[#0F172A] shadow-sm'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            All Tools
          </button>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTool(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors select-none ${
                activeTool === tab.id
                  ? 'bg-[#0F172A] text-[#F9C80E] shadow-sm'
                  : 'bg-white hover:bg-amber-50 border border-slate-200 text-[#0F172A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {onBackToRoom && (
          <button
            type="button"
            onClick={onBackToRoom}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors shrink-0 select-none"
          >
            Back to Room
          </button>
        )}
      </div>

      {/* Content Viewport */}
      <div data-tour="tour-tools-content" className="flex-1 min-h-0 overflow-y-auto">
        {activeTool === null && (
          <div className="w-full max-w-4xl mx-auto p-4 sm:p-6">
            <div data-tour="tour-tools-hub" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTool(tab.id)}
                  className="text-left bg-white hover:bg-amber-50/40 border border-slate-200 hover:border-[#F9C80E] rounded-2xl p-5 shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-3 select-none group"
                >
                  <div className="space-y-1.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F9C80E] text-[#0F172A] text-[10px] font-black uppercase tracking-wider">
                      Tool
                    </span>
                    <div className="text-base font-black text-[#0F172A] group-hover:text-slate-950">
                      {tab.label}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {tab.description}
                    </p>
                  </div>
                  <div className="text-xs font-black text-amber-700 group-hover:translate-x-0.5 transition-transform">
                    Open →
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTool === 'merger' && (
          <ImageMergerWorkspace
            onSendToRoom={onSendMergedToRoom}
            canSendToRoom={canSendToRoom}
            isRoomSending={isRoomSending}
          />
        )}

        {activeTool === 'daylight' && (
          <iframe
            title="Daylight photo — in development"
            src="/tools/daylight/index.html"
            className="w-full min-h-[760px] h-[calc(100vh-8.5rem)] border-0 bg-slate-50"
          />
        )}

        {activeTool === 'guide' && role === 'captain' && (
          <div className="w-full max-w-4xl mx-auto p-4 sm:p-6 space-y-5">
            {/* Golden Rules Banner */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F9C80E] text-[#0F172A] text-[10px] font-black uppercase tracking-wider select-none">
                    Quick Checklist
                  </span>
                  <h2 className="text-lg font-black text-[#0F172A] select-none">
                    How to Capture Sharp Document Photos
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTool('merger')}
                  className="px-3.5 py-2 rounded-xl bg-[#F9C80E] hover:bg-amber-400 text-[#0F172A] text-xs font-black cursor-pointer transition-colors shrink-0 select-none"
                >
                  Open Image Merger
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 space-y-1">
                  <div className="text-xs font-black text-[#0F172A]">1. Glare-Free Light</div>
                  <p className="text-xs font-medium text-slate-700 leading-relaxed">
                    Use natural daylight or soft indoor light. Turn off camera flash on glossy cards.
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 space-y-1">
                  <div className="text-xs font-black text-[#0F172A]">2. All 4 Corners Visible</div>
                  <p className="text-xs font-medium text-slate-700 leading-relaxed">
                    Lay the document flat on a contrasting table and frame all four corners inside the shot.
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 space-y-1">
                  <div className="text-xs font-black text-[#0F172A]">3. Merge Front &amp; Back</div>
                  <p className="text-xs font-medium text-slate-700 leading-relaxed">
                    For two-sided cards like DL, RC, or Aadhaar, use Image Merger to combine Front + Back cleanly.
                  </p>
                </div>
              </div>
            </section>

            {/* Per-Document Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {DOCUMENT_PHOTO_TIPS.map((tip) => (
                <section
                  key={tip.title}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-2.5"
                >
                  <h3 className="text-sm font-black text-[#0F172A] select-none">{tip.title}</h3>
                  <p className="text-xs font-semibold text-slate-600 leading-relaxed">{tip.summary}</p>
                  <ul className="space-y-1.5 pt-1">
                    {tip.checklist.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs text-slate-700">
                        <span className="mt-0.5 w-4 h-4 rounded-full bg-[#F9C80E] text-[#0F172A] text-[10px] font-black flex items-center justify-center shrink-0 select-none">
                          ✓
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        )}

        {activeTool === 'support' && role === 'captain' && (
          <div className="w-full max-w-3xl mx-auto p-4 sm:p-6 space-y-4">
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="space-y-1">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F9C80E] text-[#0F172A] text-[10px] font-black uppercase tracking-wider select-none">
                  Support &amp; Info
                </span>
                <h2 className="text-lg font-black text-[#0F172A] select-none">
                  Need Help With Your Upload Session?
                </h2>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 select-none">
                    Support Email
                  </div>
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="text-sm font-black text-[#0F172A] underline decoration-[#F9C80E] decoration-2 underline-offset-4 select-text"
                  >
                    {SUPPORT_EMAIL}
                  </a>
                </div>
                <button
                  type="button"
                  onClick={handleCopySupportEmail}
                  className="px-3.5 py-2 rounded-xl bg-[#F9C80E] hover:bg-amber-400 text-[#0F172A] text-xs font-black cursor-pointer transition-colors shrink-0 select-none"
                >
                  {copiedEmail ? 'Copied Email' : 'Copy Email'}
                </button>
              </div>

              <div className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
                <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] select-none">
                  Session Help Notes
                </h3>
                <ul className="space-y-2">
                  <li className="flex items-start gap-2">
                    <span className="mt-1 w-1.5 h-1.5 rounded-full bg-[#F9C80E] shrink-0" />
                    <span>
                      Each upload room stays active for 30 minutes. If your timer ends before you finish,
                      ask your support executive to reopen the room.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1 w-1.5 h-1.5 rounded-full bg-[#F9C80E] shrink-0" />
                    <span>
                      Only one device can stay signed into a session at a time. Signing in from another phone
                      will close the earlier session automatically.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-1 w-1.5 h-1.5 rounded-full bg-[#F9C80E] shrink-0" />
                    <span>
                      Camera and photo access are requested only when you tap to attach or capture a document.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center gap-3 text-xs font-extrabold">
                <a
                  href="/privacy"
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] transition-colors select-none"
                >
                  Privacy Policy
                </a>
                <a
                  href="/terms"
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] transition-colors select-none"
                >
                  Terms of Service
                </a>
              </div>
            </section>
          </div>
        )}

        {activeTool === 'scripts' && role === 'agent' && (
          <div className="w-full px-4 sm:px-6 py-4 grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            <section data-tour="tour-tools-scripts" className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="space-y-1">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F9C80E] text-[#0F172A] text-[10px] font-black uppercase tracking-wider select-none">
                  Executive Utilities
                </span>
                <h2 className="text-lg font-black text-[#0F172A] select-none">
                  Quick Links &amp; Scripts
                </h2>
              </div>

              {[
                {
                  id: 'rc-v7',
                  shortName: 'RC Omni v7',
                  title: 'RC Omni v7 (Recommended)',
                  desc: 'Extracts Owner, Registration, Validities & Permits across PB Wheels, CARS24, CarInfo, Spinny, Vehicleinfo, MyMotor & Vahan.',
                  code: omniRcV7Bookmarklet.trim(),
                  badge: 'Latest'
                },
                {
                  id: 'rc-v4',
                  shortName: 'RC Omni v4',
                  title: 'RC Omni v4 (Legacy)',
                  desc: 'Original Vahan Permit, Spinny, CarInfo, Vehicleinfo & PB Wheels bookmarklet.',
                  code: omniRcV4Bookmarklet.trim(),
                  badge: 'v4'
                }
              ].map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-[#0F172A]">{item.title}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#F9C80E] text-[#0F172A] text-[10px] font-black">
                        {item.badge}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-slate-600">{item.desc}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={item.code}
                      onClick={(e) => e.preventDefault()}
                      draggable
                      className="px-3 py-1.5 rounded-lg bg-[#0F172A] text-[#F9C80E] text-xs font-extrabold cursor-grab select-none"
                      title="Drag this button to your Chrome Bookmarks Bar"
                    >
                      {item.shortName}
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopy(item.id, item.code)}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-amber-50 border border-slate-300 text-[#0F172A] text-xs font-extrabold cursor-pointer select-none"
                    >
                      {copiedKey === item.id ? 'Copied!' : 'Copy Code'}
                    </button>
                  </div>
                </div>
              ))}
            </section>

            <section className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <div className="space-y-1">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-black uppercase tracking-wider select-none">
                  Direct Shortcuts
                </span>
                <h3 className="text-base font-black text-[#0F172A] select-none">
                  RC Lookup Portals
                </h3>
                <p className="text-xs text-slate-500 select-none">
                  Open any supported RC / Permit portal in a new tab, then click your RC Omni bookmarklet.
                </p>
              </div>
              <div className="space-y-4">
                {[
                  {
                    category: 'Permits',
                    sites: [
                      { name: 'Vahan Online Permit (National — All States Cab/Vehicle Permits)', url: 'https://vahan.parivahan.gov.in/onlinepermit/vahan/loginpage.xhtml', tag: 'National' },
                      { name: 'TS State Permit (Telangana Only)', url: 'https://tgtransport.net/TGCFSTONLINE/Reports/RegistrationValiditySearch.aspx', tag: 'TS State' }
                    ]
                  },
                  {
                    category: 'RC Lookups (Ranked)',
                    sites: [
                      { name: '1. CarInfo', url: 'https://www.carinfo.app/', tag: 'Mobile OTP' },
                      { name: '2. Spinny', url: 'https://www.spinny.com/rto-details/', tag: 'Mobile OTP' },
                      { name: '3. Vehicleinfo', url: 'https://vehicleinfo.app/', tag: 'Mobile OTP' },
                      { name: '4. MyMotor', url: 'https://www.mymotor.in/', tag: 'Gmail + Mobile OTP' },
                      { name: '5. PB Wheels', url: 'https://www.pbwheels.com/', tag: 'Mobile OTP' },
                      { name: '6. VahanGo', url: 'https://vahango.app/rc-details-check', tag: 'Mobile OTP' },
                      { name: '7. TS / Pre-2012 AP RC Search', url: 'https://tgtransport.net/TGCFSTONLINE/Reports/VehicleRegistrationSearch.aspx', tag: 'RC + Chassis (Unlimited)' },
                      { name: '8. CARS24 RTO', url: 'https://www.cars24.com/rto-vehicle-registration-details/', tag: 'Mobile OTP (Frequent Re-login)' }
                    ]
                  }
                ].map((group) => (
                  <div key={group.category} className="space-y-2">
                    <div className="text-[11px] font-black uppercase tracking-wider text-slate-500 select-none">
                      {group.category}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {group.sites.map((site) => (
                        <a
                          key={site.url}
                          href={site.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-amber-50 hover:border-[#F9C80E] px-3.5 py-2.5 transition-colors select-none"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[#0F172A] truncate">{site.name}</div>
                            <div className="text-[10px] text-slate-500 truncate">{site.url.replace(/^https?:\/\//, '')}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-black text-slate-700 shrink-0">
                            {site.tag} ↗
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};

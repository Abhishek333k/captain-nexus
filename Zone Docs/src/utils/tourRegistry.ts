export const PORTAL_UPDATE_VERSION = '2026-12-15-v3';

export type AgentTourTab = 'rooms' | 'tools' | 'guide';
export type AgentToolsSubTab = 'hub' | 'merger' | 'scripts';
export type AgentTourModal = 'none' | 'bug-report' | 'blocklist';
export type AdminTourModal =
  | 'none'
  | 'captain-blocklist'
  | 'access-control'
  | 'bug-reports'
  | 'report-bug';
export type AdminAllowlistSubTab = 'allowlist' | 'blocklist';

export interface TourStepConfig {
  id: string;
  target: string;
  title: string;
  description: string;
  isNew?: boolean;
  placement?:
    | 'top'
    | 'top-start'
    | 'top-end'
    | 'bottom'
    | 'bottom-start'
    | 'bottom-end'
    | 'left'
    | 'right'
    | 'auto'
    | 'center';
  tab?: AgentTourTab;
  toolsSubTab?: AgentToolsSubTab;
  agentModal?: AgentTourModal;
  adminModal?: AdminTourModal;
  adminAllowlistTab?: AdminAllowlistSubTab;
}

export const AGENT_TOUR_REGISTRY: TourStepConfig[] = [
  {
    id: 'agent-rooms-tab',
    target: 'tour-rooms',
    tab: 'rooms',
    agentModal: 'none',
    placement: 'bottom',
    title: 'Rooms Tab',
    description:
      'Manage 30-minute Captain document rooms, chat live, and inspect Driving Licence, RC, Permit, Aadhaar, and PAN photos.'
  },
  {
    id: 'agent-create-room',
    target: 'tour-create-room',
    tab: 'rooms',
    agentModal: 'none',
    placement: 'right',
    title: 'Open 30-Min Document Room',
    description:
      'Enter the 10-digit Captain mobile number, choose the issue reason, and start a 30-minute document room.'
  },
  {
    id: 'agent-tools-hub',
    target: 'tour-tools-hub',
    tab: 'tools',
    toolsSubTab: 'hub',
    agentModal: 'none',
    placement: 'bottom',
    isNew: true,
    title: 'Tools Hub',
    description:
      'Switch to Tools without losing active room drafts and choose Image Merger or Quick Links & Scripts. Daylight is still in development and might not work properly at all.'
  },
  {
    id: 'agent-tools-merger',
    target: 'tour-tools-merger',
    tab: 'tools',
    toolsSubTab: 'merger',
    agentModal: 'none',
    placement: 'bottom',
    isNew: true,
    title: 'Image Merger',
    description:
      'Combine Front and Back photos vertically or side by side, then export or send directly to an active room.'
  },
  {
    id: 'agent-tools-scripts',
    target: 'tour-tools-scripts',
    tab: 'tools',
    toolsSubTab: 'scripts',
    agentModal: 'none',
    placement: 'bottom',
    isNew: true,
    title: 'Quick Links & Scripts',
    description:
      'Copy RC Omni v7 or v4 bookmarklets and open National Vahan or TS State Permit shortcuts in one click.'
  },
  {
    id: 'agent-guide-mindmap',
    target: 'tour-guide-root',
    tab: 'guide',
    agentModal: 'none',
    placement: 'bottom',
    isNew: true,
    title: 'Interactive Mind-Map Guide',
    description:
      'Explore expandable flowcharts for DL Lifecycle, RC & Permits, Photo Updates, and Vehicle Class Upgrades.'
  },
  {
    id: 'agent-bug-button',
    target: 'tour-bug',
    tab: 'rooms',
    agentModal: 'none',
    placement: 'bottom',
    title: 'Report Bug / Bottleneck',
    description:
      'Report workflow or interface issues directly from the header whenever something slows down your work.'
  },
  {
    id: 'agent-bug-modal-category',
    target: 'tour-bug-category',
    tab: 'rooms',
    agentModal: 'bug-report',
    placement: 'bottom',
    isNew: true,
    title: 'Select Issue Category',
    description:
      'Pick the matching category inside the Bug Report dialog so reports reach the right team quickly.'
  },
  {
    id: 'agent-bug-modal-details',
    target: 'tour-bug-details',
    tab: 'rooms',
    agentModal: 'bug-report',
    placement: 'top',
    title: 'Notes, Screenshot & Submit',
    description:
      'Add issue details, attach an optional screenshot, and submit the report directly from here.'
  },
  {
    id: 'agent-blocklist-modal',
    target: 'tour-blocklist-form',
    tab: 'rooms',
    agentModal: 'blocklist',
    placement: 'bottom',
    title: 'Blocked Captains',
    description:
      'Block abusive 10-digit Captain mobile numbers from opening rooms. Admins handle unblocking.'
  }
];

export const ADMIN_TOUR_REGISTRY: TourStepConfig[] = [
  {
    id: 'admin-kpis',
    target: 'tour-kpis',
    adminModal: 'none',
    placement: 'bottom',
    title: 'Live Ops KPIs',
    description:
      'Track Live, Expiring (<5m), Expired, Frozen, and Closed counts, online Executives, click-to-filter pills, and Refresh.'
  },
  {
    id: 'admin-agent-load',
    target: 'tour-agent-load',
    adminModal: 'none',
    placement: 'right',
    title: 'Active Executive Load',
    description:
      'Monitor per-executive active counts, switch Load or Soonest sort, and click an executive to filter rooms.'
  },
  {
    id: 'admin-rooms-table',
    target: 'tour-rooms-table',
    adminModal: 'none',
    placement: 'bottom',
    title: 'Rooms Filter & Moderation',
    description:
      'Filter by status tab, search any 10-digit Captain mobile number, and run Inspect, Freeze, or Close actions.'
  },
  {
    id: 'admin-export',
    target: 'tour-export',
    adminModal: 'none',
    placement: 'bottom',
    isNew: true,
    title: 'Export CSV',
    description: 'Download the visible rooms table as a CSV report with one click.'
  },
  {
    id: 'admin-blocklist-modal',
    target: 'tour-blocklist-form',
    adminModal: 'captain-blocklist',
    placement: 'bottom',
    title: 'Captain Mobile Blocklist',
    description:
      'Block or unblock 10-digit Captain mobile numbers and manage block reasons inside this dialog.'
  },
  {
    id: 'admin-access-tabs',
    target: 'tour-access-tabs',
    adminModal: 'access-control',
    adminAllowlistTab: 'allowlist',
    placement: 'bottom',
    title: 'Executive Access Control',
    description:
      'Switch between Allowlist and Blocklist tabs to manage which Executives can sign in.'
  },
  {
    id: 'admin-access-form',
    target: 'tour-access-form',
    adminModal: 'access-control',
    adminAllowlistTab: 'blocklist',
    placement: 'bottom',
    isNew: true,
    title: 'Manage Executive Emails',
    description:
      'Enter an Executive email and optional note in the form to update access permissions immediately.'
  },
  {
    id: 'admin-bug-reports-modal',
    target: 'tour-bug-reports-header',
    adminModal: 'bug-reports',
    placement: 'bottom',
    isNew: true,
    title: 'Bug Reports Inbox',
    description:
      'Review submitted reports, inspect attached screenshots, and resolve or reopen items.'
  },
  {
    id: 'admin-report-bug-modal',
    target: 'tour-bug-category',
    adminModal: 'report-bug',
    placement: 'bottom',
    title: 'Report Admin Issue',
    description: 'Categorize and log operational issues directly from the Admin dashboard.'
  }
];

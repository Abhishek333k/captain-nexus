export type UserRole = 'captain' | 'agent' | 'admin';

export type CaptainSignOutReason = 'manual' | 'displaced' | 'expired' | 'blocked';

export interface DocsSessionUser {
  uid: string;
  role: UserRole;
  displayName: string;
  email?: string;
  phone?: string;
  sessionToken?: string;
}

export const DISPOSITION_OPTIONS = [
  'Camera / Hardware Error in App',
  '24hr Verification Freeze / Stuck Pending',
  'Unable to Upload / Submit Selected Photos',
  'Live Selfie / Face-Scan Rejection',
  'Document Rejected (Blur / Glare / Cropped)',
  'Name / DOB / RC Ownership Mismatch',
  'Commercial Permit / Fitness / Road Tax Update',
  'Other'
] as const;

export const DOC_CATEGORY_OPTIONS = [
  'Profile Picture',
  'Driving Licence (DL)',
  'Registration Certificate (RC)',
  'PAN Card',
  'Aadhaar Card',
  'Commercial Permit',
  'Fitness Certificate',
  'Insurance',
  'Road Tax',
  'Other Document'
] as const;

export interface DocChannel {
  id: string;
  captainPhone: string;
  captainName?: string;
  agentEmail: string;
  agentName: string;
  status: 'active' | 'closed' | 'frozen';
  disposition: string;
  dispositionNote?: string;
  activeSessionToken?: string;
  captainLanguage?: string;
  flaggedReason?: string;
  lastMessage?: string;
  lastUpdatedAt: number;
  createdAt: number;
  expiresAt: number;
  closedAt?: number;
  closedBy?: string;
  durationSeconds?: number;
}

export interface ChannelAttachment {
  name: string;
  docCategory?: string;
  mimeType: string;
  url: string;
  originalBytes: number;
  compressedBytes: number;
}

export interface ChannelMessage {
  id: string;
  senderRole: UserRole;
  senderLabel: string;
  text: string;
  attachment?: ChannelAttachment;
  createdAt: number;
}

export type AdminRoomStatusFilter = 'live' | 'expiring' | 'expired' | 'frozen' | 'closed' | 'all';

export interface AdminKpiCounts {
  live: number;
  expiring: number;
  expired: number;
  frozen: number;
  closed: number;
}

export interface AgentLoadSummary {
  agentEmail: string;
  agentName: string;
  activeCount: number;
  expiringCount: number;
  soonestExpiresAt: number;
  latestUpdatedAt: number;
}

export interface RoomMessagesThreadProps {
  messages: ChannelMessage[];
  viewerRole: UserRole;
  theme: 'light' | 'dark';
  onPreviewAttachment: (att: ChannelAttachment) => void;
  hasEarlier?: boolean;
  loadingEarlier?: boolean;
  onLoadEarlier?: () => void;
  loading?: boolean;
  emptyLabel?: string;
}

export interface AdminDashboardProps {
  user: DocsSessionUser;
  onSignOut: () => void;
}

export interface CaptainBlockEntry {
  phone: string;
  reason: string;
  blockedBy: string;
  blockedByRole: 'admin' | 'agent';
  blockedAt: number;
  active: boolean;
}

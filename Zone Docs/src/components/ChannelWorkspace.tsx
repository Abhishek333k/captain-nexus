import React from 'react';
import { DocsSessionUser } from '../types';
import { AdminDashboard } from './admin/AdminDashboard';
import { CaptainPortal } from './CaptainPortal';
import { ExecutivePortal } from './ExecutivePortal';

interface ChannelWorkspaceProps {
  user: DocsSessionUser;
  onSignOut: () => void;
}

export const ChannelWorkspace: React.FC<ChannelWorkspaceProps> = ({ user, onSignOut }) => {
  if (user.role === 'admin') {
    return <AdminDashboard user={user} onSignOut={onSignOut} />;
  }
  if (user.role === 'captain') {
    return <CaptainPortal user={user} onSignOut={onSignOut} />;
  }
  return <ExecutivePortal user={user} onSignOut={onSignOut} />;
};

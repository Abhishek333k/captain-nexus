import React from 'react';
import ReactDOM from 'react-dom/client';
import '../src/index.css';
import { ExecutivePortal } from '../src/components/ExecutivePortal';
import { AdminDashboard } from '../src/components/admin/AdminDashboard';
import type { DocsSessionUser } from '../src/types';

const params = new URLSearchParams(window.location.search);
const portal = params.get('portal') === 'admin' ? 'admin' : 'agent';

const AGENT_USER: DocsSessionUser = {
  uid: 'e2e_agent_1',
  role: 'agent',
  displayName: 'Asha Support',
  email: 'asha@ally.rapido.bike'
};

const ADMIN_USER: DocsSessionUser = {
  uid: 'e2e_admin_1',
  role: 'admin',
  displayName: 'Ops Lead',
  email: 'ops@silenvault.com'
};

const noop = () => {};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {portal === 'admin' ? (
      <AdminDashboard user={ADMIN_USER} onSignOut={noop} />
    ) : (
      <ExecutivePortal user={AGENT_USER} onSignOut={noop} />
    )}
  </React.StrictMode>
);

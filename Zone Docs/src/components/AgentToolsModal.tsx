import React from 'react';
import { ToolsWorkspace } from './ToolsWorkspace';

interface AgentToolsModalProps {
  onClose: () => void;
}

/** @deprecated Use <ToolsWorkspace role="agent" /> inline instead. */
export const AgentToolsModal: React.FC<AgentToolsModalProps> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Agent Tools"
    >
      <div className="w-full max-w-4xl h-[88vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        <ToolsWorkspace role="agent" onBackToRoom={onClose} />
      </div>
    </div>
  );
};

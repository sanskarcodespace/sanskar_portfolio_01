'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { Enquiry } from './Enquiry';
import './enquiry.css';

const Open = createContext<(project: boolean) => void>(() => {});

export function EnquiryProvider({ children }: { children: ReactNode }) {
  const [entry, setEntry] = useState<'all' | 'project' | null>(null);
  return (
    <Open.Provider value={(project) => setEntry(project ? 'project' : 'all')}>
      {children}
      {entry && <Enquiry project={entry === 'project'} dismiss={() => setEntry(null)} />}
    </Open.Provider>
  );
}

export function HireButton({
  children,
  className,
  project = false,
  beforeOpen,
}: {
  children: ReactNode;
  className: string;
  project?: boolean;
  beforeOpen?: () => void;
}) {
  const open = useContext(Open);
  return (
    <button
      className={className}
      type="button"
      aria-haspopup="dialog"
      onClick={(event) => {
        event.currentTarget.focus({ preventScroll: true });
        beforeOpen?.();
        open(project);
      }}
    >
      {children}
    </button>
  );
}

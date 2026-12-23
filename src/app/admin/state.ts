import { createContext, useContext } from 'react';
import type { AdminData, Tag, Issue, Category, Media } from '@/lib/portfolio-admin/types';

export type Panel =
  | { kind: 'edit' | 'copy' | 'options' | 'history'; article: Issue }
  | { kind: 'new' | 'activity' | 'upload' }
  | { kind: 'category'; category?: Category }
  | { kind: 'tag'; tag?: Tag }
  | { kind: 'media' | 'replace'; asset: Media }
  | {
      kind: 'confirm';
      table: 'articles' | 'tags' | 'categories' | 'media_assets';
      id: string;
      expected?: string;
      label: string;
      archive: boolean;
    };
export const Workspace = createContext<{
  data: AdminData;
  open: (dialog: Panel | null) => void;
  logout: () => void;
  save: (body: object) => Promise<void>;
  busy: boolean;
  error: string;
} | null>(null);
export const usePortfolioAdmin = () => useContext(Workspace)!;

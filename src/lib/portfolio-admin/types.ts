export type Theme = 'forest' | 'clay' | 'ink';
export type Status = 'published' | 'archived' | 'scheduled' | 'draft';
export type Category = {
  id: string;
  name: string;
  description: string;
  accent: string;
  slug: string;
  archived_at: string | null;
};
export type Tag = Pick<Category, 'id' | 'name' | 'archived_at'>;
export type Media = {
  id: string;
  filename: string;
  alt: string;
  caption: string;
  public_path: string | null;
  bytes: number;
  width: number;
  height: number;
  archived_at: string | null;
};
export type Settings = {
  author_name: string;
  bio: string;
  default_category: string | null;
  photo_id: string | null;
  social_id: string | null;
  journal_title: string;
  description: string;
  appearance: 'light' | 'dark';
  default_status: 'draft';
};
export type Issue = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  theme: Theme;
  featured: boolean;
  volume: number;
  author_name: string;
  status: Status;
  reading_minutes: number;
  design: import('../journal/document').Design;
  published_at: string | null;
  scheduled_at: string | null;
  edition_saved_at: string | null;
  origin_key: string | null;
  category_id: string;
  cover_id: string | null;
  social_id: string | null;
  seo_title: string;
  seo_description: string;
  updated_at: string;
  article_tags: { tag_id: string; position: number }[];
};
export type EventRow = { created_at: string; entity: string; label: string; action: string };
export type AdminData = {
  hosted?: boolean;
  uploadMB?: number;
  articles: Issue[];
  categories: Category[];
  tags: Tag[];
  media: Media[];
  settings: Settings;
  activity: EventRow[];
};
export const management = [
  'homepage',
  'about',
  'github',
  'projects',
  'experience',
  'skills',
  'certificates',
  'services',
  'testimonials',
  'contact',
  'navigation',
  'resume',
  'appearance',
  'knowledge',
  'seo-settings',
  'backup',
  'history',
] as const;
export type Screen =
  | (typeof management)[number]
  | 'dashboard'
  | 'analytics'
  | 'seo'
  | 'automation'
  | 'articles'
  | 'drafts'
  | 'media'
  | 'categories'
  | 'settings';
export function imagePath(asset?: Media) {
  return asset?.public_path || (asset ? '/api/admin/media/' + asset.id : '');
}

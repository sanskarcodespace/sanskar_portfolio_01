export const categories = [
  'Web Development',
  'AI & Automation',
  'Business',
  'Research',
  'Behind the Build',
] as const;
export type Category = (typeof categories)[number];

export type Article = {
  id: string;
  slug: string;
  volume: string;
  title: string;
  subtitle: string;
  description: string;
  author: string;
  category: string;
  tags: string[];
  cover: {
    design?: import('./document').Design;
    custom?: boolean;
    image: string;
    alt: string;
    theme: 'forest' | 'clay' | 'ink';
    emphasis: string;
  };
  content: string[];
  status: 'draft' | 'published';
  publishedAt: string | null;
  updatedAt: string | null;
  readingMinutes: number;
  featured: boolean;
  seo: {
    title: string;
    description: string;
    socialImage: string;
    ogTitle?: string;
    ogDescription?: string;
    socialAlt?: string;
  };
  links: { label: string; href: string }[];
};

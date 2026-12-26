// No topic, URL or search query supplied by an editor is forwarded to a research website.
export const references: [RegExp, string, string][] = [
  [/freelanc|client|handover/i, 'W3C · Planning accessibility', 'https://www.w3.org/WAI/planning/'],
  [
    /\bai\b|language model|groq|llm/i,
    'NIST · AI risk management',
    'https://www.nist.gov/itl/ai-risk-management-framework',
  ],
  [/narrowing/i, 'TypeScript · Narrowing', 'https://www.typescriptlang.org/docs/handbook/2/narrowing.html'],
  [
    /cach|etag|http|कैश/i,
    'MDN · HTTP caching',
    'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching',
  ],
  [
    /cach|etag|http|कैश/i,
    'MDN · Cache-Control',
    'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control',
  ],
  [
    /accessib|aria|screen reader|wcag|सुलभ/i,
    'W3C · Accessibility',
    'https://www.w3.org/WAI/fundamentals/accessibility-intro/',
  ],
  [
    /image|webp|portrait|फोटो/i,
    'MDN · Responsive images',
    'https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Responsive_images',
  ],
  [/react|component/i, 'React · Thinking in React', 'https://react.dev/learn/thinking-in-react'],
  [
    /next\.?js|rendering/i,
    'Next.js · Pages and layouts',
    'https://nextjs.org/docs/app/getting-started/layouts-and-pages',
  ],
  [/automation|n8n|workflow/i, 'n8n · Workflows', 'https://docs.n8n.io/workflows/'],
  [
    /supabase|row.level|rls/i,
    'Supabase · Row level security',
    'https://supabase.com/docs/guides/database/postgres/row-level-security',
  ],
  [/performance|web vitals|speed/i, 'web.dev · Web Vitals', 'https://web.dev/articles/vitals'],
  [
    /seo|search engine/i,
    'Google Search · SEO guide',
    'https://developers.google.com/search/docs/fundamentals/seo-starter-guide',
  ],
  [
    /typescript/i,
    'TypeScript · Everyday types',
    'https://www.typescriptlang.org/docs/handbook/2/everyday-types.html',
  ],
  [
    /javascript|async|promise/i,
    'MDN · Promises',
    'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises',
  ],
  [/quantum|qubit|क्वांटम/i, 'IBM · Quantum computing', 'https://www.ibm.com/think/topics/quantum-computing'],
];

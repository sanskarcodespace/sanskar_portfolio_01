// Offline, operator-run importer. No server secrets enter the web app.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import ts from 'typescript';
import sharp from 'sharp';
import { createClient } from '@supabase/supabase-js';

const { PORTFOLIO_SUPABASE_URL: url, PORTFOLIO_ADMIN_OWNER_ID: owner, PORTFOLIO_SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
if (!url || !owner || !key || !/^http:\/\/127\.0\.0\.1:\d+$/.test(url))
  throw Error('Use a local stack and an operator environment.');
const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
// Read only the frozen Phase 10.3 source modules, independent of Next's renderer.
const lib = path.resolve('src/lib');
function load(name, base = lib) {
  if (name === 'server-only') return {};
  const file = path.resolve(base, name + '.ts');
  const text = fs.readFileSync(file, 'utf8');
  const { outputText } = ts.transpileModule(text, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const out = {};
  Function('exports', 'require', outputText)(out, (n) => load(n, path.dirname(file)));
  return out;
}
const seeds = path.resolve('private/journal');
const hasSeeds = fs.existsSync(path.join(seeds, 'originals.ts'));
const { manuscripts } = hasSeeds ? load('manuscripts', seeds) : {};
const { categories } = load('journal/articles');
const originals = hasSeeds ? load('originals', seeds).originalArticles() : [];
async function result(q) {
  const { data, error } = await q;
  if (error) throw Error('Import failed. Database code ' + error.code);
  return data;
}
const old = await result(db.from('articles').select('origin_key'));
const incoming = originals.filter((a) => !old.some((x) => x.origin_key === a.id));
if (hasSeeds && !incoming.length) {
  console.log('All source identifiers already exist. No writes.');
  process.exit(0);
}
async function once(table, by, values) {
  const column = table === 'journal_settings' ? 'owner_id' : 'id';
  const present = await result(db.from(table).select(column).eq(by, values[by]).maybeSingle());
  if (present) return present[column];
  return (await result(db.from(table).insert(values).select(column).single()))[column];
}
const category = {},
  images = {};
for (const [i, name] of categories.entries()) {
  category[name] = await once('categories', 'slug', {
    name,
    slug: ['web-development', 'ai-automation', 'business', 'research', 'behind-the-build'][i],
    accent: ['#21563f', '#a43d1c', '#976321', '#203e73', '#82526b'][i],
  });
}
const assets = originals.map((a) => [a.cover.image, a.cover.alt]);
assets.push(
  ['/hero-suit-400.webp', 'Sanskar Sharma in a charcoal suit'],
  ['/sanskar-social.jpg', 'Sanskar Sharma’s portfolio'],
);
for (const [public_path, alt] of assets) {
  const filename = path.basename(public_path),
    file = 'public' + public_path;
  const { width, height } = await sharp(file).metadata();
  images[public_path] = await once('media_assets', 'public_path', {
    filename,
    public_path,
    width,
    height,
    bytes: fs.statSync(file).size,
    alt,
  });
}
await once('journal_settings', 'owner_id', {
  owner_id: owner,
  author_name: originals[0]?.author ?? load('profile').profile.name,
  bio: 'I build web applications and client websites. I also explore workflow automation and quantum computing.',
  photo_id: images['/hero-suit-400.webp'],
  default_category: category[categories[0]],
  journal_title: 'My Digital Journal.',
  description:
    'I write about the decisions behind my code, from the way a meal gets logged to what a small quantum experiment can tell us.',
  social_id: images['/sanskar-social.jpg'],
});
for (const a of incoming) {
  const tags = [];
  for (const name of a.tags) tags.push(await once('tags', 'name', { name }));
  const row = {
    origin_key: a.id,
    slug: a.slug,
    volume: Number(a.volume),
    title: a.title,
    subtitle: a.subtitle,
    description: a.description,
    author_name: a.author,
    author_id: owner,
    category_id: category[a.category],
    content: manuscripts[a.id],
    excerpt: a.content,
    links: a.links,
    cover_id: images[a.cover.image],
    theme: a.cover.theme,
    emphasis: a.cover.emphasis,
    reading_minutes: a.readingMinutes,
    featured: a.featured,
    status: 'draft',
    seo_title: a.seo.title,
    seo_description: a.seo.description,
  };
  await result(db.rpc('import_issue', { doc: row, tag_ids: tags }));
  const saved = await result(
    db
      .from('articles')
      .select(Object.keys(row).join(',') + ',article_tags(tag_id,position)')
      .eq('origin_key', a.id)
      .single(),
  );
  const { article_tags, ...stored } = saved;
  assert.deepStrictEqual(stored, row);
  assert.deepStrictEqual(
    article_tags.sort((a, b) => a.position - b.position).map((t) => t.tag_id),
    tags,
  );
  console.log('Draft import verified.');
}

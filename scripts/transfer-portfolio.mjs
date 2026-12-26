// Operator only. psql reads credentials from the environment, never command arguments.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { homedir } from 'node:os';
import { createClient } from '@supabase/supabase-js';

function check(ok, step) {
  if (!ok) throw Error(step);
}
function run(sql, target = false) {
  const env = { ...process.env };
  if (!target) {
    const source = JSON.parse(readFileSync(resolve(homedir(), '.sanskar-portfolio-admin/status.json')));
    const url = new URL(source.env.DB_URL);
    check(
      !source.linked_project &&
        source.identity.project_root === process.cwd() &&
        url.hostname === '127.0.0.1',
      'Source',
    );
    Object.assign(env, {
      PGHOST: url.hostname,
      PGPORT: url.port,
      PGDATABASE: url.pathname.slice(1) || 'postgres',
      PGUSER: url.username,
      PGPASSWORD: decodeURIComponent(url.password),
      PGSSLMODE: 'disable',
    });
    check(
      process.env.PGHOST !== env.PGHOST || process.env.PGPORT !== env.PGPORT,
      'Separate databases required',
    );
  }
  const r = spawnSync('psql', ['-XqAt', '-v', 'ON_ERROR_STOP=1'], {
    env,
    encoding: 'utf8',
    input: sql,
    maxBuffer: 16000000,
  });
  check(r.status === 0, 'Database refused operation ' + (r.stderr?.match(/ERROR:\s*[a-z ]+/i)?.[0] || ''));
  return r.stdout.trim();
}
const controls =
  'singleton,paused,daily_limit,monthly_limit,editorial,optimize,cadence,research_at,research_day';
const selects = {
  categories: 'select * from public.categories',
  tags: 'select * from public.tags where id in (select tag_id from public.article_tags where article_id in (select id from originals))',
  media_assets: 'select * from public.media_assets where public_path is not null',
  journal_settings: 'select * from public.journal_settings',
  articles: 'select * from originals',
  article_tags: 'select * from public.article_tags where article_id in (select id from originals)',
  article_revisions: 'select * from public.article_revisions where article_id in (select id from originals)',
  automation_control: 'select ' + controls + ' from public.automation_control',
};
const projection =
  'with originals as (select * from public.articles where origin_key is not null) select jsonb_build_object(' +
  Object.entries(selects)
    .map(
      ([table, q]) =>
        "'" +
        table +
        '\',(select jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text collate "C") from (' +
        q +
        ') t)',
    )
    .join(',') +
  ')';
const tables = Object.keys(selects).filter((t) => t !== 'automation_control');
const audit = "set timezone='UTC'; " + projection + ';';
async function transfer() {
  const { PGHOST, PGSSLMODE, PORTFOLIO_TRANSFER_URL: url, PORTFOLIO_TRANSFER_SECRET: key } = process.env;
  check(
    !process.env.VERCEL &&
      key &&
      ((PGHOST === '127.0.0.1' && /^http:\/\/127\.0\.0\.1:\d+$/.test(url)) ||
        (PGSSLMODE === 'verify-full' &&
          /^https:\/\/[a-z]{20}\.supabase\.co$/.test(url) &&
          PGHOST === 'db.' + new URL(url).hostname)),
    'Dedicated destination required',
  );
  const bundle = JSON.parse(run(audit));
  check(
    bundle.articles.length === 3 &&
      bundle.articles.every(
        (a) => a.status === 'draft' && !a.published_at && !a.scheduled_at && !a.approved_at && !a.archived_at,
      ),
    'Expected three private originals',
  );
  check(
    bundle.article_revisions.every((r) => r.snapshot.status === 'draft') && bundle.media_assets.length === 5,
    'Review source selection',
  );
  const email = run(
    'select email from auth.users join public.admin_profiles using(id) where enabled and email_confirmed_at is not null;',
  );
  check(/^[^@\s]+@[^@\s]+$/.test(email), 'Verified source owner required');
  const settings = await fetch(url + '/auth/v1/settings', {
    headers: { apikey: process.env.PORTFOLIO_TRANSFER_PUBLIC },
    redirect: 'error',
  }).then((r) => r.json());
  check(
    settings.disable_signup && settings.external?.email && !settings.external?.anonymous,
    'Lock down Auth first',
  );
  const api = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const bucket = api.storage.from('portfolio-originals');
  const verify = process.argv[2] === '--verify';
  check(verify || process.argv[2] === '--import', 'Choose --import or --verify');
  if (!verify) {
    check(
      run(
        "select not exists(select from public.admin_profiles) and not exists(select from public.articles) and not exists(select from public.media_assets) and not exists(select from storage.objects) and not exists(select from auth.users) and (select count(*) from pg_tables where schemaname='public' and rowsecurity)=16",
        true,
      ) === 't',
      'Destination must be empty, migrated and protected',
    );
    const result = await api.auth.admin.createUser({ email, email_confirm: true });
    check(result.data.user && !result.error, 'Provision new owner');
  }
  const owners = await api.auth.admin.listUsers();
  const user = owners.data.users[0];
  check(owners.data.users.length === 1 && user.email === email && user.email_confirmed_at, 'Owner mismatch');
  const old = bundle.journal_settings[0].owner_id;
  bundle.journal_settings[0].owner_id = user.id;
  for (const row of [...bundle.articles, ...bundle.article_revisions.map((r) => r.snapshot)]) {
    check(row.author_id === old, 'Unexpected author');
    row.author_id = user.id;
  }
  for (const a of bundle.media_assets) {
    const name = a.public_path.slice(1);
    check(!name.includes('..') && /^[a-z0-9/-]+\.(jpg|svg|webp)$/.test(name), 'Unexpected public path');
    const file = readFileSync('public/' + name);
    const contentType = name.endsWith('jpg')
      ? 'image/jpeg'
      : name.endsWith('svg')
        ? 'image/svg+xml'
        : 'image/webp';
    if (!verify)
      check(
        !(await bucket.upload(name, file, { contentType, upsert: false })).error,
        'Original asset upload',
      );
    const copy = await bucket.download(name);
    check(copy.data && Buffer.from(await copy.data.arrayBuffer()).equals(file), 'Media verification');
  }
  const data = Buffer.from(JSON.stringify(bundle)).toString('base64');
  const input =
    "begin; set local timezone='UTC'; create temp table package(data text) on commit drop;\ncopy package from stdin;\n" +
    data +
    "\n\\.\ncreate temp view payload as select convert_from(decode(data,'base64'),'utf8')::jsonb as doc from package;\n";
  const load = tables
    .map(
      (t) =>
        'alter table public.' +
        t +
        ' disable trigger user; insert into public.' +
        t +
        ' overriding system value select r.* from payload,jsonb_populate_recordset(null::public.' +
        t +
        ",doc->'" +
        t +
        "') r; alter table public." +
        t +
        ' enable trigger user;',
    )
    .join('\n');
  const insert =
    "insert into public.admin_profiles(id) select (doc#>>'{journal_settings,0,owner_id}')::uuid from payload;\n" +
    load +
    '\nupdate public.automation_control set (' +
    controls +
    ')=(select ' +
    controls +
    " from payload,jsonb_populate_recordset(null::public.automation_control,doc->'automation_control') r);" +
    "alter sequence public.articles_volume_seq restart with 4; do $$begin execute format('alter sequence public.article_revisions_id_seq restart with %s',(select max(id)+1 from public.article_revisions));end$$;";
  const checks =
    'do $$begin if (' +
    projection +
    ") is distinct from (select doc from payload) or (select count(*) from public.articles)<>3 or exists(select from public.journal_editions) or exists(select from public.analytics_totals) or exists(select from public.automation_jobs) or exists(select from public.editorial_calendar) or exists(select from journal_private.editorial_clock) or exists(select from journal_private.analytics_keys) then raise exception 'transfer mismatch'; end if;end$$;";
  run(input + (verify ? '' : insert) + checks + 'commit;', true);
  console.log('Verified', Object.fromEntries(Object.entries(bundle).map(([t, v]) => [t, v.length])));
}
transfer().catch((e) => {
  console.error(e.stack?.includes('at check (') ? e.message : 'Operator check failed');
  process.exitCode = 1;
});

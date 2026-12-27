import 'server-only';
import { isRestricted } from '../ask/guide';
import type { portfolioGuide } from '../cms/assistant';
import type { Site } from '../cms/model';
import { readFeed } from './feed';
import { breakdown, quantity, languages, stamp, sum, summary } from './types';

export async function githubReply(site: Site, question: string, plan: ReturnType<typeof portfolioGuide>) {
  const q = question.trim().toLowerCase();
  if (
    site.gitPage[0]?.assistant !== '1' ||
    site.ai[0].projects !== '1' ||
    isRestricted(q) ||
    /\b(?:private|password|email|token|secret)\b/.test(q)
  )
    return;
  if (site.faq.some((r) => r.question.trim().toLowerCase() === q)) return;
  const metrics =
    /\b(?:repos|repositories|commits?|contributions?|pull requests?|developer activity)\b|कमिट|योगदान|रिपॉजिटरी/;
  const git = /github|गिटहब/;
  if (
    !metrics.test(q) &&
    !(git.test(q) && /stats|activity|star|fork|how many|language|public|recent|feature|कितने|भाषा/.test(q))
  )
    return;
  const { local } = plan;
  const text = (en: string, hi: string, mix: string) => ({ en, hi, mix })[local.lang];
  const feed = await readFeed(site);
  plan.fixed = true;
  local.projects = [];
  local.actions = ['activity', 'github'];
  local.suggestions = [];
  if (!feed) {
    plan.answer = text(
      'Public GitHub statistics are unavailable right now.',
      'अभी GitHub के सार्वजनिक आँकड़े उपलब्ध नहीं हैं।',
      'Abhi public GitHub stats available nahi hain.',
    );
    return;
  }
  const repo = feed.repos
    .filter((r) => [r.name, r.projectName].some((s) => s && q.includes(s.toLowerCase())))
    .sort((a, b) => b.name.length - a.name.length)[0];
  if (repo) {
    const c = repo.activity;
    plan.answer = [
      repo.name + ' · ' + repo.stars + ' ★ · ' + quantity(repo.forks, 'fork'),
      repo.language,
      !repo.fork &&
        text(
          breakdown(c) + ' over 365 days',
          '365 दिनों में ' + c.commits + ' कमिट, ' + c.pulls + ' पुल रिक्वेस्ट और ' + c.issues + ' इश्यू मिले।',
          '365 din mein ' +
            quantity(c.commits, 'commit') +
            ', ' +
            quantity(c.pulls, 'pull request') +
            ' aur ' +
            quantity(c.issues, 'issue'),
        ),
      text('Partial public data', 'आंशिक सार्वजनिक जानकारी', 'Partial public data') +
        ' · ' +
        stamp(feed.at),
    ]
      .filter(Boolean)
      .join(' · ');
    const index = site.projects.findIndex((p) => p.slug === repo.project);
    if (index >= 0) local.projects = [index];
    return;
  }
  const { count, stars, forks, totals } = summary(feed);
  const partial = feed.filtered || feed.partial.length;
  const names = languages(feed.repos)
    .slice(0, 3)
    .map(([name]) => name)
    .join(', ');
  const featured = feed.repos
    .filter((r) => r.featured)
    .slice(0, 3)
    .map((r) => r.name);
  const latest = [...feed.repos].sort((a, b) => b.updated.localeCompare(a.updated))[0];
  plan.answer = [
    text(
      'GitHub shows ' +
        quantity(count, 'public repository', 'public repositories') +
        ' here, with ' +
        quantity(stars, 'star') +
        ' and ' +
        quantity(forks, 'fork') +
        '.',
      'यहाँ GitHub की ' +
        count +
        ' सार्वजनिक रिपॉज़िटरी हैं, जिन पर ' +
        stars +
        ' स्टार और ' +
        forks +
        ' फ़ोर्क हैं।',
      'Yahan GitHub ki ' +
        count +
        ' public repositories hain, ' +
        stars +
        ' stars aur ' +
        forks +
        ' forks ke saath.',
    ),
    text(
      'Over 365 days, GitHub indexed ' +
        quantity(totals.commits, 'commit') +
        ' out of ' +
        quantity(sum(totals), 'tracked contribution') +
        '. This partial count includes commits, new issues and pull requests in these public, non-fork repositories.',
      '365 दिनों में ' +
        sum(totals) +
        ' सार्वजनिक योगदान मिले, जिनमें ' +
        totals.commits +
        ' कमिट हैं। इसमें सिर्फ़ मूल रिपॉज़िटरी के कमिट, नए इश्यू और पुल रिक्वेस्ट शामिल हैं।',
      '365 din mein ' +
        sum(totals) +
        ' public contributions mile, jinmein ' +
        totals.commits +
        ' indexed commits hain. Sirf original repos ke commits, naye issues aur pull requests count kiye hain.',
    ),
    names &&
      /language|भाषा/.test(q) &&
      text('Most code by size', 'कोड के आकार के अनुसार', 'Code size ke hisaab se') + ' · ' + names + '.',
    latest &&
      /recent|latest|last|हाल/.test(q) &&
      text('Last updated', 'आखिरी अपडेट', 'Last update') +
        ' · ' +
        latest.name +
        ' · ' +
        stamp(Date.parse(latest.updated)) +
        '.',
    featured.length > 0 &&
      /feature|repos|project/.test(q) &&
      text('Featured', 'चुनिंदा', 'Featured') + ' · ' + featured.join(', ') + '.',
    (partial ? text('Partial results · ', 'आंशिक जानकारी · ', 'Partial data · ') : '') +
      (feed.error ? text('Saved copy', 'सहेजी गई जानकारी', 'Saved copy') : 'GitHub') +
      ' · ' +
      stamp(feed.at),
  ]
    .filter(Boolean)
    .join(' ');
}

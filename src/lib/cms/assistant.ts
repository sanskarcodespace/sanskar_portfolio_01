import 'server-only';
import { guide, isRestricted } from '../ask/guide';
import { sensitive, type Role } from '../ask/protocol';
import { original } from './defaults';
import { publish } from './check';
import { timeline, lines, type Site } from './model';

const standard = publish(original());
const known = ['fitsnap', 'halima-fitness-club', 'sanskar-studio'];
const join = (fields: string[]) => fields.filter((x) => x && !sensitive(x)).join(' · ');
const clean = (s: string) =>
  s
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export function portfolioGuide(site: Site, questions: string[], role: Role | null) {
  const ai = site.ai[0],
    h = site.home[0],
    query = questions.at(-1)!.toLowerCase();
  const lang = ai.language === 'Automatic' ? undefined : ai.language;
  const plan = guide(lang ? [...questions.slice(0, -1), query + ' in ' + lang] : questions, role);
  const { local, topic } = plan;
  const available = ai.projects === '1' ? site.projects : [];
  const jobs = ai.experience === '1' ? timeline(site) : [];
  const skills = ai.skills === '1' ? site.skills : [];
  const services = ai.services === '1' ? site.services : [];
  const certs = ai.certificates === '1' ? site.certificates : [];
  local.projects = local.projects
    .map((n) => available.findIndex((p) => p.id === known[n]))
    .filter((n) => n >= 0);
  const jobText = jobs.map((j) => clean(join([j.title, j.organisation, j.date, ...j.points]))),
    projectText = available.map((p) =>
      clean(join([p.name, p.summary, p.intro, p.stack, p.solution, p.outcome])),
    );
  const skillText = skills.map((k) => clean(join([k.name, k.items, k.proof, k.description])));
  const serviceText = services.map((s) => clean(join([s.name, s.description, s.features, s.duration])));
  const credentialText = certs.map((c) => clean(join([c.title, c.issuer, c.issued, c.skills])));
  const page = site.bioPage[0];
  const honours =
    ai.experience === '1' && page?.showAwards === '1'
      ? site.honours.map((a) => clean(join([a.title, a.issuer, a.issued, a.description])))
      : [];
  const bio =
    ai.experience === '1' && page
      ? [page.opening, page.philosophy, page.goals, ...site.notes.map((n) => n.body)]
          .filter(Boolean)
          .map(clean)
      : [];
  const baseline =
    equal(
      jobText,
      timeline(standard).map((j) => clean(join([j.title, j.organisation, j.date, ...j.points]))),
    ) &&
    equal(
      skillText,
      standard.skills.map((k) => clean(join([k.name, k.items, k.proof, k.description]))),
    ) &&
    equal(
      available.map((p) => [
        p.id,
        p.name,
        p.intro,
        p.description,
        p.stack,
        p.live,
        p.github,
        p.summary,
        p.solution,
        p.outcome,
      ]),
      standard.projects.map((p) => [
        p.id,
        p.name,
        p.intro,
        p.description,
        p.stack,
        p.live,
        p.github,
        p.summary,
        p.solution,
        p.outcome,
      ]),
    ) &&
    [h.name, h.role, h.city, h.hometown].every(
      (v, i) =>
        v ===
        [standard.home[0].name, standard.home[0].role, standard.home[0].city, standard.home[0].hometown][
          i
        ],
    ) &&
    !ai.facts &&
    !services.length &&
    !certs.length;
  const missing =
    ai.fallback ||
    {
      en: 'I don’t have verified information about that.',
      hi: 'इस बारे में पक्की जानकारी उपलब्ध नहीं है।',
      mix: 'Is baare mein verified details nahi hain.',
    }[local.lang];
  const faq = site.faq.find((f) => f.question.trim().toLowerCase() === query.trim());
  const literal = (answer: string) => ({
    ...plan,
    answer: sensitive(answer) ? missing : answer,
    fixed: true,
  });
  if (faq && !isRestricted(query)) return literal(faq.answer);
  const credential = /\b(?:certificates?|certifications?|credentials?)\b|प्रमाणपत्र|सर्टिफिकेट/gi;
  if (query.match(credential) && !isRestricted(query.replace(credential, ''))) {
    const empty = {
      en: 'There are no public certificates to share yet.',
      hi: 'अभी साझा करने के लिए कोई सार्वजनिक प्रमाणपत्र नहीं है।',
      mix: 'Abhi koi public certificate available nahi hai.',
    };
    return literal(credentialText.join('\n').slice(0, 900) || empty[local.lang]);
  }
  if (!isRestricted(query)) {
    if (/\b(goals?|philosophy|working principle|what.s next)\b/.test(query) && bio.length) {
      const statement = /goal|next/.test(query) ? page.goals : page.philosophy;
      if (statement) return literal(statement);
    }
    if (/achiev|honour|award/.test(query) && honours.length)
      return literal(
        [...honours, ...jobText.filter((_, i) => jobs[i].type === 'Award')].join('\n').slice(0, 950),
      );

    const match = skills.findIndex((s) =>
      s.items
        .toLowerCase()
        .split(/[,\n]/)
        .some((t) => t.trim().length > 2 && query.includes(t.trim())),
    );
    if (
      match >= 0 &&
      topic !== 'projects' &&
      topic !== 'results' &&
      local.lang === 'en' &&
      !/research|study|accuracy|client|budget|price|hire/.test(query) &&
      !available.some((p) => query.includes(p.name.toLowerCase()))
    ) {
      local.projects = available.flatMap((p, i) => (p.id === skills[match].project ? [i] : []));
      return literal(skillText[match].slice(0, 820));
    }
  }
  if (
    baseline &&
    !honours.length &&
    equal(
      bio,
      [
        standard.bioPage[0].opening,
        standard.bioPage[0].philosophy,
        standard.bioPage[0].goals,
        ...standard.notes.map((n) => n.body),
      ]
        .filter(Boolean)
        .map(clean),
    )
  ) {
    if (topic === 'unknown' && ai.fallback) return literal(missing);
    return { ...plan, reference: undefined };
  }
  const overview = join([h.name, h.role, h.city, h.hometown && 'Hometown ' + h.hometown]);
  const external = [
    overview,
    ...jobText,
    ...projectText,
    ...skillText,
    ...serviceText,
    ...credentialText,
    ...honours,
    ...bio,
    ...lines(ai.facts),
  ].filter((t) => t && !sensitive(t));
  const reference = external.map(clean).join('\n').slice(0, 5200);
  const named = available.findIndex((p) => query.includes(p.name.toLowerCase()));
  const link = /\b(?:live|demo|repo|repository|github)\b|लाइव/.test(
    named >= 0 ? query.replace(available[named].name.toLowerCase(), '') : query,
  );
  const index = named >= 0 ? named : local.projects.length === 1 ? local.projects[0] : -1;
  if (['terms', 'contact', 'resume', 'theme'].includes(topic)) return { ...plan, fixed: true };
  if (isRestricted(query) && !/^.{0,40}(certificates?|certifications?)\??$/.test(query))
    return literal(missing);
  if (index >= 0 && link) {
    const p = available[index];
    local.projects = [index];
    return literal(
      /github|repo/.test(query)
        ? p.github
          ? 'Open the repository below.'
          : 'There’s no public repository listed.'
        : p.live
          ? 'Open the live demo below.'
          : 'There’s no live link listed. See the case study below.',
    );
  }
  let rows: string[] = [];
  if (named >= 0) {
    local.projects = [named];
    rows = [projectText[named]];
  } else if (/certificat|credential/.test(query)) rows = credentialText;
  else if (/service/.test(query)) rows = serviceText;
  else if (topic === 'experience') rows = jobs.map((j) => join([j.title, j.organisation, j.date]));
  else if (['skills', 'tools'].includes(topic)) rows = skillText;
  else if (topic === 'projects') {
    rows = projectText;
    local.projects = available.slice(0, 3).map((_, i) => i);
  } else if (index >= 0) rows = [projectText[index]];
  else if (['research', 'results', 'award', 'education', 'pixie', 'freelance'].includes(topic)) {
    const ids: Record<string, string> = {
      research: 'Research',
      results: 'Research',
      award: 'Award',
      education: 'Education',
      pixie: 'Internship',
      freelance: 'Freelance',
    };
    rows = jobText.filter((_, i) => jobs[i].type === ids[topic]);
  } else if (topic === 'about' || topic === 'location') rows = [overview, ...jobText];
  else if (topic === 'hire' || topic === 'website')
    rows = [h.status, 'Share the role or scope so availability can be confirmed.'];
  else {
    const words = query.match(/[\p{L}\p{N}]{4,}/gu) || [];
    rows = external.filter((t) => words.some((w) => t.toLowerCase().includes(w)));
  }
  const answer =
    rows
      .filter(Boolean)
      .slice(0, topic === 'experience' ? 12 : 4)
      .join('\n')
      .slice(0, 950) || missing;
  return { ...plan, fixed: false, answer: sensitive(answer) ? missing : answer, reference };
}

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
  const skillText = skills.map((k) => clean(join([k.name, k.items, k.proof])));
  const serviceText = services.map((s) => clean(join([s.name, s.description, s.features, s.duration])));
  const credentialText = certs.map((c) => clean(join([c.title, c.issuer, c.issued, c.skills])));
  const baseline =
    equal(
      jobText,
      timeline(standard).map((j) => clean(join([j.title, j.organisation, j.date, ...j.points]))),
    ) &&
    equal(
      skillText,
      standard.skills.map((k) => clean(join([k.name, k.items, k.proof]))),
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
  if (baseline) {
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

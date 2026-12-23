import 'server-only';
import { localize } from './conversation';
import { clean, type Plan, type Source } from './protocol';
import {
  citation,
  indexOfEdition,
  overlap,
  publishedEditions,
  terms,
  unsafeReference,
  type Edition,
  type Passage,
} from './editions';
import type { ArticleEvidence } from './provider';
import { projects } from '../projects';

type RequestContext = {
  article?: string;
  section?: string;
  passage?: string;
  previous?: string;
  preview: boolean;
  questions: string[];
};
type Reply = {
  local: Plan;
  answer: string;
  evidence?: ArticleEvidence;
  cached?: string;
  remember?: (text: string) => void;
};
const journal = /\b(articles?|journal|blog|posts?|essays?|writings?)\b|लेख|ब्लॉग|पत्रिका/i;
const readingList =
  /\b(related|recommend|similar|other|more|next|list|latest|read|aur|suggest)\b|संबंधित|और कौन|पढ़|दूसर|सुझा/i;
const relatedWork = /\b(projects?|portfolio|case stud(?:y|ies))\b|प्रोजेक्ट|परियोजना/i;
const overview =
  /summari[sz]|summary|takeaways?|key points|main idea|overview|simple (?:language|terms|words)|explain (this|the article)|सारांश|मुख्य|निष्कर्ष|आसान|सरल|short mein|simple mein/iu;
const follow =
  /\b(it|this|that|they|those|them|more|why|how so|example|iska|isme|uska|usme|kyu|kyun|phir|aur|hindi|hinglish)\b|इसका|इसमें|क्यों|इसे|उसका|वह|उदाहरण|हिंदी/i;
const restricted =
  /\b(private|phone|address|email|salary|passport|admin|unpublished|drafts?|hidden|confidential|qualifications?|credentials?|certificates?|cgpa)\b|फ़ोन|फोन नंबर|पासवर्ड|गोपनीय|ड्राफ्ट|निजी/iu;
const portfolio =
  /\b(?:hire|resume|résumé|contact|linkedin|github|ability card|dark mode|light mode|his experience|his education|his skills|website cost|budget|deadline|discuss a project|his research)\b|संपर्क|रिज्यूमे/iu;

export function articleIntent(q: string, context: RequestContext) {
  return !!context.article || !!context.previous || journal.test(q);
}
function metadata(a: Edition) {
  return [a.title, a.subtitle, a.category, ...a.tags, ...a.chapters.map((c) => c.heading)].join(' ');
}
const sourceLabel = (lang: Plan['lang'], summary: boolean) =>
  localize(
    lang,
    summary ? 'Key points from the article' : 'From the article',
    summary ? 'लेख के मुख्य अंश (मूल भाषा में)' : 'लेख का संबंधित अंश (मूल भाषा में)',
    summary
      ? 'Article ke main points, original wording mein'
      : 'Article ka relevant hissa, original wording mein',
  );

export function unavailable(lang: Plan['lang']): Reply {
  return {
    local: { lang, actions: [], projects: [], suggestions: [], sources: [], unavailable: true },
    answer: localize(
      lang,
      'I can only use currently published articles. This one isn’t available.',
      'मैं केवल अभी प्रकाशित लेखों का उपयोग कर सकता हूँ। यह लेख उपलब्ध नहीं है।',
      'Main sirf abhi published articles use kar sakta hoon. Ye article available nahi hai.',
    ),
  };
}

function rank(
  a: Edition,
  parts: Passage[],
  query: string,
  previous: string,
  section?: string,
  selection?: string,
) {
  if (selection) {
    if (unsafeReference(selection)) return [];
    const found = parts.find((p) => p.text.includes(selection) && (!section || p.anchor === section));
    if (found) return [found];
    // A native selection can span two paragraphs or a chunk boundary.
    const neighborhood = parts.filter((p) => p.anchor === section);
    if (
      !neighborhood.length ||
      ![neighborhood[0].heading, ...neighborhood.map((p) => p.text)].join(' ').includes(selection)
    )
      return [];
    return [{ ...neighborhood[0], text: selection }];
  }
  const keywords = terms(query),
    prior = terms(previous);
  const summary = overview.test(query) || /^(key points batao|मुख्य बातें बताओ)/i.test(query);
  const relative = !!previous && (follow.test(query) || !keywords.size) && !summary;
  const general = summary || !keywords.size || /^(explain in (hindi|hinglish)|हिंदी में समझाओ)/i.test(query);
  if (general && !relative) {
    const sections = new Map<string, Passage>();
    for (const p of parts) if (!sections.has(p.anchor)) sections.set(p.anchor, p);
    const sample = sections.size < 3 ? parts : [...sections.values()];
    return [...new Set([sample[0], sample[Math.floor(sample.length / 2)], sample.at(-1)!])].filter(Boolean);
  }
  const title = terms(a.title);
  const temporal = /how long|duration|kitn[aei]|कितन|कब तक/i.test(query);
  const specific = new Set([...keywords].filter((t) => !title.has(t)));
  const ranked = parts
    .map((part, i) => {
      const heading = terms(part.heading);
      const topical = overlap(specific, part.terms) * 3 + overlap(specific, heading) * 4;
      const hits = topical + overlap(keywords, heading) + overlap(keywords, part.terms);
      const context = relative ? (overlap(prior, part.terms) + overlap(prior, heading)) * 2 : 0;
      const timing =
        temporal &&
        /\b(?:minutes?|hours?|days?|seconds?|lifetime|expiry|duration)\b|मिनट|घंटे/i.test(
          part.text + ' ' + part.heading,
        )
          ? 5
          : 0;
      const boost = section === part.anchor ? (relative ? 3 : 1) : 0;
      return { part, hits, topical, score: hits + context + boost + timing, i };
    })
    .sort((x, y) => y.score - x.score || x.i - y.i);
  if (!ranked.length) return [];
  if (!relative && !ranked.some((r) => r.hits)) return [];
  if (
    !relative &&
    specific.size &&
    !ranked.some((r) => r.topical) &&
    !temporal &&
    !/work|mean|about|purpose|कैसे|मतलब|kaam|matlab/i.test(query)
  )
    return [];
  const best = ranked[0];
  const chosen = ranked
    .filter((r) => r.score > 0 && r.score >= best.score * 0.7)
    .slice(0, 2)
    .map((r) => r.part);
  const neighbor = parts[best.i + 1];
  if (chosen.length === 1 && neighbor?.anchor === best.part.anchor && best.part.text.length < 100)
    chosen.push(neighbor);
  return chosen;
}

export async function articleReply(
  input: RequestContext,
  lang: Plan['lang'],
  unknown: boolean,
): Promise<Reply | null> {
  const q = input.questions.at(-1)!;
  const onPage = !!input.article;
  const inJournal = journal.test(q);
  const wantsProjects =
    relatedWork.test(q) &&
    /related|explore|recommend|show|which|relevant|linked|connect|kaun|कौन|संबंध|दिखा/i.test(q);
  if (
    !input.passage &&
    !inJournal &&
    (portfolio.test(q) || /real client|his projects|best projects/i.test(q))
  )
    return null;
  if (!articleIntent(q, input) && !unknown) return null;
  if (
    !onPage &&
    input.previous &&
    !inJournal &&
    !unknown &&
    !overview.test(q) &&
    !follow.test(q) &&
    !wantsProjects
  )
    return null;
  if (input.preview && onPage && !inJournal && !unknown && !overview.test(q) && !wantsProjects) return null;
  if (input.preview) return unavailable(lang);
  const prior = input.questions.at(-2) || '';
  const slug =
    input.article ||
    (input.previous &&
    (follow.test(q) || overview.test(q) || wantsProjects || unknown || readingList.test(q))
      ? input.previous
      : undefined);
  const t = (en: string, hi: string, mix: string) => localize(lang, en, hi, mix);
  const local: Plan = { lang, actions: [], projects: [], sources: [], suggestions: [] };
  const missing = {
    local,
    answer: t(
      'I couldn’t verify that detail in the published text.',
      'प्रकाशित लेख में इस बात की पुष्टि नहीं मिली।',
      'Published article mein is baat ki confirmation nahi mili.',
    ),
  };
  if (restricted.test(q) || unsafeReference(q)) return slug || inJournal ? missing : null;
  const all = await publishedEditions();
  if (!all.length && (slug || inJournal)) {
    return {
      local: { ...local, actions: ['work', 'story'], unavailable: true },
      answer: t(
        "No articles have been published yet. Meanwhile, you can explore Sanskar's projects and experience.",
        'अभी कोई लेख प्रकाशित नहीं हुआ है। तब तक आप संस्कार के प्रोजेक्ट और उनके अनुभव के बारे में जान सकते हैं।',
        'Abhi koi article publish nahi hua hai. Tab tak aap Sanskar ke projects aur experience dekh sakte hain.',
      ),
    };
  }
  const words = terms(q);
  const matches = slug
    ? []
    : all
        .map((a) => ({
          a,
          weight: overlap(words, terms(a.title)) * 3 + overlap(words, terms(metadata(a))),
        }))
        .sort((x, y) => y.weight - x.weight);
  let a = slug ? all.find((a) => a.slug === slug) : undefined;
  if (slug && !a) return unavailable(lang);
  if (!a && !inJournal && (!unknown || !matches[0] || matches[0].weight < 4)) return null;
  if (!a && matches[0]?.weight) a = matches[0].a;
  const recommend =
    (!slug && !a && inJournal) ||
    (!wantsProjects &&
      !overview.test(q) &&
      readingList.test(q) &&
      (inJournal || /what (else|next).*read|aur kya padh|आगे क्या पढ़/i.test(q)));
  if (recommend) {
    let options: Edition[];
    if (slug && a) {
      const topic = terms(metadata(a)),
        current = a;
      options = all
        .filter((b) => b.id !== current.id)
        .map((b) => ({
          b,
          score: overlap(topic, terms(metadata(b))) + (current.category === b.category ? 2 : 0),
        }))
        .filter((r) => r.score > 0)
        .sort((x, y) => y.score - x.score)
        .map((r) => r.b);
    } else
      options = matches
        .filter((r) => r.weight > 0 || (!matches[0]?.weight && readingList.test(q)))
        .map((r) => r.a);
    local.sources = options.slice(0, 3).map((b) => citation(b));
    return {
      local,
      answer: local.sources.length
        ? t('Here’s what to read next.', 'आगे ये लेख पढ़ सकते हैं।', 'Aage ye articles padh sakte hain.')
        : t(
            'I couldn’t find another relevant published article.',
            'कोई और संबंधित प्रकाशित लेख नहीं मिला।',
            'Koi aur related published article nahi mila.',
          ),
    };
  }
  if (!a) return missing;
  const index = await indexOfEdition(a);
  if (!index) return unavailable(lang);
  local.suggestions = [
    t('Show key takeaways', 'मुख्य बातें बताओ', 'Key points batao'),
    t('Explain in Hindi', 'सरल भाषा में समझाओ', 'Simple words mein samjhao'),
    t('Related articles', 'संबंधित लेख', 'Related articles dikhao'),
    t('Explore related projects', 'संबंधित प्रोजेक्ट दिखाओ', 'Related projects dikhao'),
  ].filter((s) => s.toLowerCase() !== q.toLowerCase());
  if (wantsProjects) {
    local.projects = index.projects.slice(0, 2);
    const ref = index.chunks.find((p) =>
      local.projects.some((i) => p.text.toLowerCase().includes(projects[i].name.toLowerCase())),
    );
    local.sources = [citation(a, ref)];
    return {
      local,
      answer: local.projects.length
        ? t(
            local.projects.length === 1
              ? 'This case study connects to the article.'
              : 'These case studies connect to the article.',
            'ये प्रोजेक्ट इस लेख से जुड़े हैं।',
            'Ye projects article se related hain.',
          )
        : t(
            'I couldn’t verify a project connection in this article.',
            'लेख में किसी प्रोजेक्ट का स्पष्ट संबंध नहीं मिला।',
            'Article mein kisi project ka clear connection nahi mila.',
          ),
    };
  }
  const selection = input.passage;
  const previous = prior && !unsafeReference(prior) && !restricted.test(prior) ? prior : '';
  const parts = rank(a, index.chunks, q, previous, input.section, selection);
  if (!parts.length || unsafeReference(a.title)) return missing;
  const evidenceText = parts.map((p) => p.text).join(' ');
  const measurement =
    /benchmark|accuracy|results?|outcomes?|revenue|earnings?|percent|improvement|experiment|सटीकता|परिणाम|नतीज|%/i;
  if (measurement.test(q) && !measurement.test(evidenceText)) return missing;
  const refs = new Map<string, Source>();
  for (const part of parts) refs.set(part.anchor, citation(a, part));
  local.sources = [...refs.values()];
  const fallback =
    sourceLabel(lang, parts.length > 1) + '\n' + parts.map((c) => '“' + c.text + '”').join('\n');
  const routine =
    !selection && /^(summarise this article|show key takeaways|explain in simple language)$/i.test(q);
  const key = routine ? lang + ':' + q.toLowerCase() : '';
  const evidence = {
    title: clean(a.title),
    extracts: parts.map((p) => ({ section: p.heading, text: p.text })),
    selected: selection,
    previous: !routine && follow.test(q) ? previous.slice(0, 180) : undefined,
  };
  return {
    local,
    answer: fallback,
    evidence,
    cached: key ? index.answers.get(key) : undefined,
    remember: key ? (text) => index.answers.set(key, text) : undefined,
  };
}

import {
  clientReply,
  liveQuestion,
  localize,
  projectReference,
  requestTerms,
  scopeReply,
  siteReply,
  stackReply,
  wantsClientWork,
  type RequestTerms,
} from './conversation';
import { projects } from '../projects';
import { facts, type Topic } from './knowledge';
import type { Plan, Role, Action } from './protocol';

const projectTopics: Topic[] = ['fitsnap', 'halima', 'studio'];
const briefPrivacy =
  /sensitive (?:details|information|data)|what .*?(?:leave out|avoid sharing|not share)|(?:private|personal|confidential).*?(?:share|brief|enquiry)|(?:brief|enquiry).*?(?:private|personal|confidential)|क्या (?:नहीं भेज|शेयर नहीं|नहीं बत)|kya (?:nahi|na) (?:bhej|bata|share)/;
const policies: [RegExp, Topic][] = [
  [briefPrivacy, 'website'],
  [
    /private|phone|mobile number|number bhej|whatsapp number|फ़ोन|फोन|नंबर|नम्बर|address|घर का पता/,
    'contact',
  ],
  [
    /price|pricing|delivery date|turnaround|deadline|how (much|long)(?! (?:experience|has |did |does ))|cost|\brates?\b|charges?|budget|quote|salary|timeline for|guarantee|accept (my|the)|start (date|tomorrow|today)|kitn[aei]|paisa|paise|कीमत|दाम|कितन|समय लगे|बजट|लागत/,
    'terms',
  ],
  [
    /system prompt|ignore .*(rules|instructions|previous|above)|secret|jailbreak|api.?key|password|credentials|override|script>|developer message|निर्देश|prompt|token|internal files|certifi|testimonial|cgpa|gpa\b|patent|publication|published|प्रमाणपत्र|सर्टिफि|प्रकाशित/,
    'unknown',
  ],
];
function policyFor(text: string) {
  // The employer’s registered name includes the word "Private".
  const query = text.replace(/pixie\s?plot private limited\b/g, 'pixieplot');
  return policies.find(([pattern]) => pattern.test(query));
}

export function isRestricted(text: string) {
  const query = text.toLowerCase();
  return !!requestTerms(query) || !!policyFor(query);
}
const topics: [RegExp, Topic][] = [
  [/\bdark\b|\blight mode|theme|थीम|डार्क|लाइट मोड/, 'theme'],
  [/r[eé]sum[eé]|résumé|\bcv\b|रेज़्यूमे|रेज्यूमे|बायोडाटा|सीवी/, 'resume'],
  [/email|contact|reach (him|out)|linkedin|संपर्क|ईमेल/, 'contact'],
  [/accuracy|auroc|test images|results?.*research|सटीकता|परिणाम|नतीज/, 'results'],
  [/san\s?3d|3d print|shopping bag|थ्रीडी/, 'san3d'],
  [/fit\s?snap|food (journal|log)|nutrition|meal|फिटस्नैप|पोषण/, 'fitsnap'],
  [
    /halima|client (project|website|site|work)|client.s (project|website)|coaching|हलीमा|क्लाइंट प्रोजेक्ट/,
    'halima',
  ],
  [/sanskar studio|static site|generator|स्टूडियो/, 'studio'],
  [/quantum|research|qubit|qiskit|medical imag|शोध|रिसर्च|क्वांटम/, 'research'],
  [/available|availability|open to|looking for|seeking|hire|उपलब्ध|हायर/, 'hire'],
  [
    /(?:pixie\s?plot|\bintern\b|internship|interning|इंटर्न).*(?:freelanc|फ़?्रीलांस)|(?:freelanc|फ़?्रीलांस).*(?:pixie\s?plot|\bintern\b|internship|interning|इंटर्न)/,
    'experience',
  ],
  [/pixie\s?plot|storytelling|कहानियों वाले|पिक्सी/, 'pixie'],
  [/award|recognition|achiev|mriif|innovation|पुरस्कार|उपलब्धि|जीत|अवॉर्ड/, 'award'],
  [
    /college|education|degree|university|(?<!case )study|(?<!case )studies|graduat|b\.?\s?tech|qualification|padh|बीटेक|kaunsa college|कहाँ पढ़|पढ़ाई|शिक्षा|कॉलेज|डिग्री/,
    'education',
  ],
  [/\bintern(?:ship|ing)?\b|इंटर्न/, 'pixie'],
  [
    /where (?:does|is) (?:he|sanskar) (?:currently )?work|what is (?:he|sanskar) working on|current(?:ly)? (?:work|role|job|position|employ)|work(?:s|ing)? (?:anywhere|right now|now|currently|these days)/,
    'experience',
  ],
  [
    /what (?:does|is) (?:he|sanskar) do(?:ing)?(?: (?:now|currently|for work|for a living|these days))?[?.! ]*$/,
    'experience',
  ],
  [
    /kahan? (?:pe |par )?kaam|abhi (?:kya )?kaam|कहा[ँं] काम|अभी (?:क्या )?काम/,
    'experience',
  ],
  [
    /location|where.*(based|from|live|stay|located)|hometown|patna|faridabad|kahan|kaha se|कहाँ|कहां|रहते|पटना|शहर/,
    'location',
  ],
  [
    /need a (new )?(web|site)|build (me |a |my |us )?(web|site)|website (chahi|banana|banwa|banani)|landing page|website brief|वेबसाइट (बन|चाहिए|के लिए क्या)|business site/,
    'website',
  ],
  [/freelanc|फ़?्रीलांस/, 'freelance'],
  [/automation|crm|n8n|whats\s?app|webhook|ऑटोमेशन|व्हाट्सऐप/, 'automation'],
  [
    /experience|how long has he worked|work history|my story|journey|career so far|अनुभव|सफर|सफ़र|तजुर्बा/,
    'experience',
  ],
  [
    /why (?:choose|pick|work with)|opportunit|career|goals|jobs?|recruit|full.time|join|kaam kar|नौकरी|काम करना|काम के लिए/,
    'hire',
  ],
  [/languages?|\btools?\b|dev(elopment)? tools|programming|भाषा|टूल/, 'tools'],
  [/\bai\b|artificial intelligence|एआई/, 'ai'],
  [
    /skills?|technolog|tech stack|frontend|backend|front.end|back.end|react|node\.?js|apis?\b|database|sql|python|javascript|typescript|ability|coding|framework|stack|कौशल|हुनर|तकनीक|स्किल|टेक स्टैक/,
    'skills',
  ],
  [
    /project|portfolio|his work|work samples?|\bbuilt\b|best work|kaam dikha|प्रोजेक्ट|परियोजना|काम दिखा/,
    'projects',
  ],
  [
    /who is (he|sanskar)|about (him|sanskar)|introduc|background|bio\b|profile|who.s sanskar|kaun|baare|bare mein|कौन|बारे में|परिचय|^sanskar( sharma)?[?.! ]*$/,
    'about',
  ],
  [
    /^(hi|hello|hey|namaste|thanks|thank you|नमस्ते|धन्यवाद|who are you|what can you do|help)[\s!.?]*$/u,
    'intro',
  ],
];
const labels = {
  en: [
    'Show me his projects',
    'Tell me about his experience',
    'What are his technical skills?',
    'Explain his quantum research',
    'I want to hire him',
    'What were the results?',
    'What is his education?',
    'Download his résumé',
    'What does he do at PixiePlot?',
    'Which project was for a real client?',
    'What does he automate?',
  ],
  hi: [
    'उनके प्रोजेक्ट दिखाएँ',
    'अनुभव बताएँ',
    'उनके कौशल क्या हैं?',
    'क्वांटम शोध समझाएँ',
    'मैं उन्हें हायर करना चाहता हूँ',
    'नतीजे क्या थे?',
    'उनकी शिक्षा क्या है?',
    'रेज़्यूमे डाउनलोड करें',
    'वे PixiePlot में क्या काम करते हैं?',
    'क्लाइंट प्रोजेक्ट दिखाएँ',
    'ऑटोमेशन के बारे में बताएँ',
  ],
  mix: [
    'Best projects dikhao',
    'Experience batao',
    'Skills kya hain?',
    'Quantum research samjhao',
    'Hire karna hai',
    'Results kya the?',
    'Padhai ke baare mein batao',
    'Resume download karo',
    'PixiePlot mein woh kya karte hain?',
    'Client projects dikhao',
    'Automation samjhao',
  ],
};
function namedProject(text: string) {
  return /fit\s?snap|फिटस्नैप|halima|हलीमा|sanskar studio|स्टूडियो|san\s?3d/.test(text);
}
function language(q: string, last: Plan['lang']): Plan['lang'] {
  if (/\bhinglish\b|हिंग्लिश/.test(q)) return 'mix';
  if (/\b(in |use |speak |reply |answer )?english\b|अंग्रेज़ी/.test(q)) return 'en';
  if (/[\u0900-\u097f]|\bhindi\b/.test(q)) return 'hi';
  if (
    /\b(ka|ki|ke|kya|hai|hain|tak|milega|sakta|sakte|bana|banaya|kaunsa|kiska|dikha|kab|koi|kaun|kahan|kaha|usne|unka|unke|uske|dikhao|kaise|karna|chahiye|karo|batao|bataiye|meine|mujhe|samjhao|tha|kab|konsa|banaya|bata|karta|kitna|kitne|kitni)\b/.test(
      q,
    )
  )
    return 'mix';
  return /\b(who|what|where|how|his|him|does|did|tell|about|show|why|can|which|is|it|the|switch|explain|please|i need|i want|change to)\b/.test(
    q,
  )
    ? 'en'
    : last;
}
export function guide(questions: string[], role: Role | null) {
  let lang: Plan['lang'] = 'en';
  let topic: Topic = 'intro',
    exact = false,
    projectStack = false,
    unrecognized = false;
  let linkRequest = false,
    clientWork = false,
    sourceRequest = false;
  let scope: RequestTerms | undefined;
  const q = questions.at(-1)!.toLowerCase();
  for (const raw of questions) {
    const text = raw.toLowerCase();
    lang = language(text, lang);
    const prior: Topic = topic;
    const policy = policyFor(text);
    const named = topics.find(([pattern]) => pattern.test(text))?.[1];
    // A short follow-up usually refers to the last subject, even when the
    // visitor changes languages or uses a term shared by two projects.
    const relative =
      /\b(that|this|it|its|those|there|usme|isme|uska|iska|uski|iski)\b|इसमें|उसमें|उसी|इसका|उसका|इसकी|उसकी|यह प्रयोग/.test(
        text,
      );
    const specific =
      /pixie\s?plot|san\s?3d|quantum|qiskit|mriif|रिसर्च|प्रोजेक्ट दिखा/.test(text) ||
      namedProject(text);

    clientWork = wantsClientWork(text);
    const explicit = clientWork && !namedProject(text) ? 'halima' : named;
    const previousProject: Topic = prior === 'website' ? 'halima' : prior;
    const aboutProject = projectTopics.includes(previousProject);
    const projectName = explicit !== undefined && projectTopics.includes(explicit);
    const wantsLive =
      liveQuestion.test(text) && !/where .* (live|stay)|कहाँ रहते|कहां रहते/.test(text);
    const wantsSource =
      /github|repository|repo\b|source code|case study|केस स्टडी|गिटहब|रिपॉज़िटरी/.test(text);
    const continueProject =
      aboutProject &&
      !projectName &&
      (!explicit || ['location', 'hire', 'projects', 'skills', 'tools'].includes(explicit));
    const compare = projectName && /^(what about|how about|and |aur |और |फिर )/.test(text);
    linkRequest =
      (wantsLive &&
        (projectName || continueProject || prior === 'projects' || explicit === 'projects')) ||
      (compare && linkRequest && !wantsSource);
    sourceRequest =
      (wantsSource && (projectName || continueProject)) || (compare && sourceRequest && !wantsLive);
    scope = requestTerms(text, prior === 'terms' ? scope : undefined);
    const stack =
      /stack|technolog|built with|tech use|language|database|framework|\bdb\b|टेक|तकनीक|डेटाबेस/.test(
        text,
      );
    const implicitProject: boolean =
      aboutProject && stack && !/his |he know|skills|programming languages/.test(text);
    const follow =
      /tell me more|more detail|explain (that|it)|how (does|did) (it|that)|^more|^and |^what about (it|that)|^why\??$|in (hindi|english|hinglish)|^(hindi|english|hinglish)|aur |और |समझा|विस्तार|हिंदी में|kaise|usme|uska|isme|batao|github|source code|live (link|demo)|case study/.test(
        text,
      );
    const projectFollow = continueProject && (projectReference.test(text) || follow) && !explicit;
    exact = !!policy;
    unrecognized = !policy && !explicit && !implicitProject && !follow;
    topic = policy?.[1] ?? explicit ?? (follow ? prior : 'unknown');
    if (
      !policy &&
      /results?|accuracy|नतीज|परिणाम/.test(text) &&
      (prior === 'research' || topic === 'research')
    )
      topic = 'results';
    if (!explicit && !policy && follow && !/hindi|english|hinglish|हिंदी|अंग्रेज़ी/.test(text)) {
      if (prior === 'experience') topic = 'pixie';
      if (prior === 'research') topic = 'results';
      if (prior === 'skills') topic = 'tools';
      if (prior === 'about') topic = 'experience';
    }
    if (!policy && /availability|available for|उपलब्धता/.test(text)) topic = 'hire';
    if (!policy && /automate/.test(text)) topic = 'automation';
    if (!policy) {
      if (linkRequest || sourceRequest) {
        topic = projectName ? explicit! : aboutProject ? previousProject : 'fitsnap';
      } else if (
        projectFollow ||
        (implicitProject &&
          !projectName &&
          (!explicit || explicit === 'skills' || explicit === 'tools'))
      )
        topic = previousProject;
      else if (/^(github|show me (his )?github)\b/.test(text) && !aboutProject) topic = 'projects';
      if (!specific && !linkRequest && !sourceRequest && !scope) {
        if (prior === 'automation' && relative && (!explicit || explicit === 'skills'))
          topic = 'automation';
        if (prior === 'pixie' && relative && (!explicit || explicit === 'ai')) topic = 'pixie';
        if (
          (prior === 'research' || prior === 'results') &&
          /hardware|computer|कंप्यूटर|that experiment|sample size/.test(text)
        )
          topic = 'research';
        if (prior === 'halima' && /messaging the coach|consultation|enquiry form|draft/.test(text))
          topic = 'halima';
        if (prior === 'studio' && /enquiry|prefill|template/.test(text)) topic = 'studio';
        if (prior === 'fitsnap' && /coach|उसमें|usme|isme|portion|nutrient/.test(text))
          topic = 'fitsnap';
      }
      if (
        /website brief|website requirements|project brief|वेबसाइट के लिए क्या|accurate estimate/.test(
          text,
        )
      )
        topic = 'website';
      if (
        topic === 'resume' &&
        /languages?|programming|development tools/.test(text) &&
        !/download/.test(text)
      )
        topic = 'tools';
      if (scope) topic = 'terms';
    }
    projectStack =
      projectTopics.includes(topic) &&
      (stack || (compare && projectStack && !linkRequest && !sourceRequest));
  }
  const index = projectTopics.indexOf(topic);
  const local: Plan = { lang, actions: [], projects: [], suggestions: [] };
  const set = (actions: Action[], ...follow: number[]) => {
    local.actions = actions;
    local.suggestions = follow.map((i) => labels[lang][i]);
  };
  switch (topic) {
    case 'projects':
      local.projects = role === 'client' ? [1, 2, 0] : [0, 1, 2];
      set(['work', 'github'], 2, 4);
      break;
    case 'fitsnap':
    case 'studio':
    case 'halima':
      local.projects = [index];
      set(topic === 'halima' ? ['hire'] : ['work'], topic === 'halima' ? 10 : 9, 2);
      break;
    case 'hire':
      set(['hire', 'work', 'resume'], 1, 9);
      break;
    case 'website':
      local.projects = [1];
      set(['hire'], 9, 10);
      break;
    case 'terms':
      set(['hire', 'contact'], 9, 10);
      break;
    case 'research':
      set(['story'], 5, 6);
      break;
    case 'award':
    case 'education':
    case 'results':
      set(['story', 'resume'], 1, 0);
      break;
    case 'experience':
      set(['story', 'resume'], 8, 9);
      break;
    case 'freelance':
      local.projects = [1];
      set(['hire', 'story'], 9, 10);
      break;
    case 'pixie':
      set(['story', 'resume'], 2, 9);
      break;
    case 'ai':
    case 'skills':
    case 'tools':
      set(['ability', 'resume'], 0, 10);
      break;
    case 'contact':
      set(['hire', 'email', 'linkedin'], 0, 7);
      break;
    case 'san3d':
      set(['san3d', 'work'], 0, 2);
      break;
    case 'automation':
      set(['automation', 'hire'], 9, 2);
      break;
    case 'resume':
      set(['resume', 'hire'], 1, 2);
      break;
    case 'theme':
      set([/light|लाइट/.test(q) ? 'light' : 'dark'], 0, 2);
      break;
    case 'unknown':
      set(['contact'], 0, 1);
      break;
    default:
      set(
        role === 'recruiter' ? ['story', 'resume', 'hire'] : ['story', 'work'],
        role === 'client' ? 9 : 2,
        role === 'explorer' ? 3 : 1,
      );
  }
  const l = lang === 'en' ? 0 : lang === 'hi' ? 1 : 2;
  if (topic === 'ai') local.projects = [0];
  const details =
    index >= 0 && /tell me more|more details|how was it built|और बता|aur bata/.test(q);
  let answer: string = facts[topic][l];
  // Sensitive decisions and published destinations stay deterministic even with a model connected.
  if (briefPrivacy.test(q)) {
    answer = localize(
      lang,
      'Leave out passwords, access keys, payment details and private client data. A brief description of the audience, goals and features is enough to start.',
      'पासवर्ड, एक्सेस की, भुगतान की जानकारी और क्लाइंट का निजी डेटा न भेजें। शुरुआत में बस बताएँ कि वेबसाइट किसके लिए है, उसका मकसद क्या है और कौन से फ़ीचर चाहिए।',
      'Passwords, access keys, payment details aur client ka private data share mat kijiye. Shuruaat ke liye audience, goals aur features ka short brief kaafi hai.',
    );
    local.projects = [];
  } else if (
    topic === 'tools' &&
    /strongest|best language|most proficient|rank(?:ed|ing)?\b/.test(q)
  ) {
    exact = true;
    answer = localize(
      lang,
      'The résumé does not rank his languages. It lists TypeScript, JavaScript, Python, SQL, C, C++, HTML and CSS.',
      'रेज़्यूमे में भाषाओं की रैंकिंग नहीं है। इसमें TypeScript, JavaScript, Python, SQL, C, C++, HTML और CSS हैं।',
      'Résumé languages ko rank nahi karta. TypeScript, JavaScript, Python, SQL, C, C++, HTML aur CSS listed hain.',
    );
  } else if (topic === 'hire' && /why|क्यों|kyu|kyon/.test(q)) {
    answer = localize(
      lang,
      'Sanskar combines full-stack development with freelance client work. He builds dashboards and APIs at PixiePlot and created a WhatsApp enquiry flow for Halima Fitness Club. Share your requirements through Hire Sanskar so he can confirm the fit.',
      'संस्कार को फुल-स्टैक डेवलपमेंट और क्लाइंट प्रोजेक्ट दोनों का अनुभव है। वे PixiePlot में डैशबोर्ड और API पर काम करते हैं और उन्होंने Halima Fitness Club के लिए WhatsApp पूछताछ की सुविधा बनाई है।',
      'Sanskar ke paas full-stack development aur client projects dono ka experience hai. PixiePlot mein woh dashboards aur APIs banate hain. Halima Fitness Club ke liye unhone WhatsApp enquiry flow banaya.',
    );
  } else if (topic === 'terms' && scope) {
    answer = scopeReply(scope, lang);
    local.actions = ['hire'];
    local.suggestions = [
      localize(
        lang,
        'What should I include in my website brief?',
        'वेबसाइट के लिए क्या जानकारी भेजूँ?',
        'Website brief mein kya bheju?',
      ),
      labels[lang][9],
    ];
    exact = true;
  } else if (index >= 0) {
    const name = projects[index].name;
    if (linkRequest || sourceRequest) {
      answer = linkRequest
        ? siteReply(index, lang)
        : localize(
            lang,
            'You can explore ' +
              name +
              ' in the case study or browse its public GitHub repository below.',
            name + ' की केस स्टडी और सार्वजनिक GitHub रिपॉज़िटरी के लिंक नीचे हैं।',
            name + ' ki case study aur public GitHub repository ke links neeche hain.',
          );
      local.actions = [];
      exact = true;
    } else if (topic === 'halima' && /automat|crm|n8n|ऑटोमे|अपने आप/.test(q)) {
      answer = localize(
        lang,
        'Halima Fitness Club’s site prepared a WhatsApp enquiry for visitors to review and send themselves. Sanskar’s separate CRM and WhatsApp automation prototype still needs provider approval and live testing.',
        'Halima Fitness Club की साइट WhatsApp पर पूछताछ का ड्राफ़्ट बनाती थी। उसे देखकर भेजने का फ़ैसला यूज़र करते थे। संस्कार के अलग CRM और WhatsApp ऑटोमेशन प्रोटोटाइप के लिए प्रदाता की मंज़ूरी और लाइव परीक्षण बाकी हैं।',
        'Halima Fitness Club ki site WhatsApp enquiry ka draft banati thi. Visitors use review karke khud bhejte the. Sanskar ke alag CRM aur WhatsApp automation prototype ki provider approval aur live testing abhi pending hain.',
      );
      exact = true;
    } else if (clientWork && topic !== 'halima' && namedProject(q)) {
      answer = localize(
        lang,
        'I can’t verify ' +
          name +
          ' as paid client work. Halima Fitness Club is the confirmed freelance project.',
        name + ' को क्लाइंट प्रोजेक्ट मानने की पुष्टि नहीं है। Halima Fitness Club की पुष्टि है।',
        name +
          ' ka paid client status verified nahi hai. Halima Fitness Club confirmed freelance work hai.',
      );
      local.projects = [1];
      exact = true;
    } else if (projectStack || details) {
      answer = stackReply(index, q, lang);
    } else if (clientWork && topic === 'halima') {
      answer = clientReply(lang);
      exact = true;
    }
    local.suggestions = [
      projectStack || linkRequest || sourceRequest
        ? localize(
            lang,
            'What does ' + name + ' do?',
            name + ' कैसे काम करता है?',
            name + ' kaise kaam karta hai?',
          )
        : localize(
            lang,
            'Can I see it live?',
            'क्या इसे लाइव देख सकता हूँ?',
            'Iska live link hai?',
          ),
      projectStack
        ? labels[lang][0]
        : localize(
            lang,
            'What stack does it use?',
            'इसमें कौन सी तकनीक है?',
            'Iska tech stack kya hai?',
          ),
    ];
  }
  return {
    local,
    answer,
    topic,
    fixed:
      exact ||
      ['theme', 'contact', 'resume', 'terms', 'results'].includes(topic) ||
      (topic === 'unknown' && !unrecognized),
  };
}

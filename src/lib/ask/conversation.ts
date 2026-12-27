import { projects } from '../projects';
import type { Plan } from './protocol';

type Language = Plan['lang'];
export function localize(lang: Language, en: string, hi: string, mix: string) {
  return lang === 'en' ? en : lang === 'hi' ? hi : mix;
}

// Only display amounts and time expressions that match these formats.
// Never insert arbitrary question fragments into a generated answer.
const rupees =
  /(?:₹|\b(?:inr|rs\.?|rupees?))\s*(\d[\d,]{0,7}(?:\.\d{1,2})?k?)|\b(\d[\d,]{0,7}k?)\s*(?:rupees?|inr|rs\b|rupay|रुपये|रुपए)/i;
const weekdays = [
  ['Monday', 'सोमवार', 'somvar'],
  ['Tuesday', 'मंगलवार', 'mangalvar'],
  ['Wednesday', 'बुधवार', 'budhvar'],
  ['Thursday', 'गुरुवार', 'guruvar'],
  ['Friday', 'शुक्रवार', 'shukravar'],
  ['Saturday', 'शनिवार', 'shanivar'],
  ['Sunday', 'रविवार', 'ravivar'],
  ['tomorrow', 'कल', 'kal'],
  ['today', 'आज', 'aaj'],
] as const;
export type RequestTerms = { budget?: string; day?: (typeof weekdays)[number] };

export function requestTerms(text: string, previous?: RequestTerms): RequestTerms | undefined {
  const normalized = text.replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406));
  const amount = normalized.match(rupees);
  const value = (amount?.[1] ?? amount?.[2] ?? '').replaceAll(',', '');
  const number = Number(value.replace(/k$/i, '')) * (/k$/i.test(value) ? 1000 : 1);
  const budget =
    number > 0 && number < 1000000
      ? '₹' + number.toLocaleString('en-IN', { maximumFractionDigits: 2 })
      : undefined;
  const day = weekdays.find(
    ([en, hi, mix]) =>
      text.includes(hi) ||
      new RegExp('\\b(' + en + '|' + mix.replace('var', '[vw]aa?r') + ')\\b', 'i').test(text),
  );
  const deadline =
    day &&
    (previous ||
      /by |before |until |delivery|deliver|deadline|ready|finish|website| tak| तक|बना|डिलीवर/.test(
        text,
      ));
  if (
    !amount &&
    !deadline &&
    !/[$€£]\s*\d|within \d+ (days?|weeks?)|by (next|this) (week|month)|\d+ दिन में/.test(text)
  )
    return;
  return { budget: budget ?? previous?.budget, day: day ?? previous?.day };
}

export function scopeReply({ budget, day }: RequestTerms, lang: Language) {
  const en = day?.[0],
    hi = day?.[1];
  return localize(
    lang,
    'Sanskar needs to review your requirements before he can confirm ' +
      (budget ? 'a ' + budget + ' budget' : 'the budget') +
      ' or ' +
      (en ? 'delivery by ' + en : 'the delivery date') +
      '. Use Hire Sanskar to share the pages, features and content you have in mind.',
    (budget ? budget + ' का बजट' : 'बजट') +
      ' और ' +
      (hi ? hi + ' तक डिलीवरी' : 'डिलीवरी की तारीख') +
      ' की पुष्टि संस्कार आपकी ज़रूरतें समझने के बाद ही कर सकते हैं। Hire Sanskar में पेज और फ़ीचर की जानकारी भेजें।',
    (budget ? budget + ' ka budget' : 'Budget') +
      ' aur ' +
      (en ? en + ' tak delivery' : 'delivery date') +
      ' confirm karne se pehle Sanskar ko requirements dekhni hongi. Hire Sanskar mein pages aur features share kar dijiye.',
  );
}

export function wantsClientWork(q: string) {
  return /\b(?:real|actual|paying|paid|freelance|external) clients?\b|\b(?:built|made|developed|work|project|done|website|one|which).*?\b(?:for|ka|ke liye) (?:an? |the )?clients?\b|\bclient (?:ke liye|ka |wala|work|project|website)|क्लाइंट (?:के लिए|वाला|का)|ग्राहक के लिए|असली क्लाइंट/.test(
    q,
  );
}

export const liveQuestion =
  /\blive (?:site|website|link|version|url|demo|project)|\b(?:view|see|visit|open|try|browse|test|check out|access|link to)\b.*(?:site|demo|live|online)|\b(?:is|go|available|currently|actually|which|project|it|site|demo|website)\b.*\blive\b|\blive\b\s*(?:\?|$|hai|dek|mil)|\b(?:visit|try) (?:it|fitsnap|halima|sanskar studio)\b|\b(?:url|deployed|demo link)\b|लाइव|वेबसाइट का लिंक|साइट देख/;
export const projectReference =
  /\b(?:its?|this|that|there|one|uska|iska|uski|iski|uske|iske|usme|isme|kaunsa|repository|repo|github|link|demo)\b|case study|source code|इसका|उसका|इसकी|उसकी|इसमें|लिंक|रिपॉज़िटरी/;

export function siteReply(index: number, lang: Language) {
  const p = projects[index];
  if ('live' in p)
    return localize(
      lang,
      'Yes, you can visit FitSnap. Choose Live demo below to open it.',
      'हाँ, FitSnap की वेबसाइट देखने के लिए नीचे Live demo चुनें।',
      'Haan, FitSnap dekhne ke liye neeche Live demo par tap karein.',
    );
  return localize(
    lang,
    'A live link for ' +
      p.name +
      ' is currently unavailable. You can explore the case study or view the public GitHub repository below.',
    p.name +
      ' का लाइव लिंक अभी उपलब्ध नहीं है। नीचे केस स्टडी या सार्वजनिक GitHub रिपॉज़िटरी देख सकते हैं।',
    p.name +
      ' ka live link abhi available nahi hai. Neeche case study ya public GitHub repository dekh sakte hain.',
  );
}

export function clientReply(lang: Language) {
  return localize(
    lang,
    'Sanskar built and deployed the Halima Fitness Club website for a freelance client. Visitors could compare ten coaching programmes and review a WhatsApp enquiry before sending it.',
    'संस्कार ने Halima Fitness Club की वेबसाइट एक फ़्रीलांस क्लाइंट के लिए बनाई थी। लोग दस कोचिंग प्रोग्राम की तुलना करके WhatsApp पर अपने लक्ष्य और पसंदीदा समय के साथ पूछताछ कर सकते हैं।',
    'Sanskar ne Halima Fitness Club ki website ek freelance client ke liye banayi thi. Visitors das coaching programmes compare karke apne goals aur preferred time ke saath WhatsApp enquiry bhej sakte hain.',
  );
}

export function stackReply(index: number, q: string, lang: Language) {
  const p = projects[index];
  if (/database|डेटाबेस|\bdb\b/.test(q)) {
    return index === 0
      ? localize(
          lang,
          'FitSnap uses PostgreSQL for data storage and Prisma to work with that data.',
          'FitSnap में डेटा PostgreSQL में रखा जाता है और Prisma से उसका इस्तेमाल होता है।',
          'FitSnap ka database PostgreSQL hai. Data access ke liye Prisma use hota hai.',
        )
      : localize(
          lang,
          'There’s no verified database listed for ' +
            p.name +
            '. Its documented stack includes ' +
            p.stack.join(', ') +
            '.',
          p.name +
            ' के लिए किसी डेटाबेस की पुष्टि नहीं हुई है। इसमें ' +
            p.stack.join(', ') +
            ' का इस्तेमाल हुआ है।',
          p.name + ' ka database verified nahi hai. Iska stack hai ' + p.stack.join(', ') + '.',
        );
  }
  return localize(
    lang,
    p.name + ' uses ' + new Intl.ListFormat('en').format(p.stack) + '.',
    p.name + ' में ' + p.stack.join(', ') + ' का इस्तेमाल हुआ है।',
    p.name + ' ka stack hai ' + p.stack.join(', ') + '.',
  );
}

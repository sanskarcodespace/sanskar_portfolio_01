// Public facts only. Sources and deliberate omissions are listed in ASK.md.
// English, Hindi and conversational Hinglish share the same fact boundaries.
import { projects } from '../projects';

export const facts = {
  about: [
    'Sanskar Sharma is a full-stack developer studying computer science in Faridabad. At PixiePlot he works on AI storytelling tools for children. His independent work ranges from a nutrition journal to a coaching website that turns enquiries into WhatsApp messages.',
    'संस्कार शर्मा फ़रीदाबाद में कंप्यूटर साइंस पढ़ रहे हैं और फुल-स्टैक डेवलपर हैं। PixiePlot में वे बच्चों के लिए AI से कहानियाँ बनाने वाले ऐप पर काम करते हैं। उन्होंने पोषण डायरी और कोचिंग वेबसाइट भी बनाई हैं।',
    'Sanskar Sharma ek full-stack developer hain aur Faridabad mein computer science padh rahe hain. PixiePlot mein woh bachchon ke liye AI storytelling app par kaam karte hain. Unhone nutrition journal aur coaching website bhi banayi hai.',
  ],
  location: [
    'His hometown is Patna, Bihar. He is currently studying in Faridabad, Haryana, India. His portfolio lists remote work.',
    'उनका घर पटना, बिहार में है। अभी वे फ़रीदाबाद, हरियाणा में पढ़ रहे हैं। उनके पोर्टफ़ोलियो में रिमोट काम का ज़िक्र है।',
    'Unka hometown Patna, Bihar hai. Abhi woh Faridabad, Haryana mein padh rahe hain. Portfolio mein remote work listed hai.',
  ],
  education: [
    'Sanskar is pursuing a B.Tech in Computer Science and Engineering at Manav Rachna International Institute of Research and Studies, Faridabad. He started in 2025 and expects to graduate in 2029.',
    'वे फ़रीदाबाद के Manav Rachna International Institute of Research and Studies से कंप्यूटर साइंस एंड इंजीनियरिंग में B.Tech कर रहे हैं। पढ़ाई 2025 में शुरू हुई और 2029 में पूरी होने की उम्मीद है।',
    'Woh Faridabad ke Manav Rachna International Institute of Research and Studies mein Computer Science and Engineering se B.Tech kar rahe hain. Course 2025 mein shuru hua, graduation 2029 mein expected hai.',
  ],
  experience: [
    'Since April 2026, Sanskar has been a Product Development Intern at PixiePlot Private Limited. He also works independently on client websites and automation prototypes, including the Halima Fitness Club website.',
    'अप्रैल 2026 से वे PixiePlot Private Limited में प्रोडक्ट डेवलपमेंट इंटर्न हैं। वे फ़्रीलांस वेबसाइट और ऑटोमेशन प्रोटोटाइप भी बनाते हैं। Halima Fitness Club उनकी क्लाइंट वेबसाइट है।',
    'April 2026 se woh PixiePlot Private Limited mein Product Development Intern hain. Saath mein freelance client websites aur automation prototypes banate hain. Halima Fitness Club unka client project hai.',
  ],
  pixie: [
    'At PixiePlot Private Limited, Sanskar has worked as a Product Development Intern since April 2026. He builds sign-in screens and dashboards, contributes to REST APIs and tests story and video generation for a children’s AI storytelling platform.',
    'अप्रैल 2026 से PixiePlot Private Limited में वे प्रोडक्ट डेवलपमेंट इंटर्न हैं। वे बच्चों के AI कहानी ऐप में साइन-इन, डैशबोर्ड और REST API पर काम करते हैं और कहानी व वीडियो बनाने की सुविधा जाँचते हैं।',
    'April 2026 se PixiePlot Private Limited mein woh Product Development Intern hain. Bachchon ke AI story app ke liye sign-in, dashboards aur REST APIs par kaam karte hain aur story aur video generation test karte hain.',
  ],
  projects: [
    'Start with FitSnap for full-stack work, Halima Fitness Club for a freelance client build, or Sanskar Studio for Python automation. Open a preview to see how each works.',
    'फुल-स्टैक काम के लिए FitSnap, क्लाइंट प्रोजेक्ट के लिए Halima Fitness Club और Python ऑटोमेशन के लिए Sanskar Studio देखें। नीचे प्रोजेक्ट खोल सकते हैं।',
    'Full-stack work ke liye FitSnap, client work ke liye Halima Fitness Club aur Python automation ke liye Sanskar Studio dekhiye. Neeche previews khol sakte hain.',
  ],
  fitsnap: [
    projects[0].intro,
    'FitSnap में फ़ोटो से खाने के सुझाव मिलते हैं। उपयोगकर्ता मात्रा जाँचकर भोजन दर्ज करते हैं और पोषण पर नज़र रखते हैं। कोच डायरी देख सकते हैं और व्यक्तिगत लक्ष्य तय कर सकते हैं।',
    'FitSnap photo se food suggestions deta hai. User portions confirm karke meal save karta hai aur nutrition track kar sakta hai. Coach food logs dekh kar personal targets set kar sakta hai.',
  ],
  halima: [
    'Sanskar built Halima Fitness Club for a freelance client. Visitors compare ten coaching programmes and prepare a WhatsApp enquiry with their goals and preferred consultation time. He also handled the domain, Vercel deployment, sitemap and Google Search Console.',
    'Halima Fitness Club एक फ़्रीलांस क्लाइंट प्रोजेक्ट है। लोग दस कोचिंग कार्यक्रमों की तुलना करके अपने लक्ष्य और समय के साथ WhatsApp संदेश तैयार कर सकते हैं। संस्कार ने डोमेन, Vercel, साइटमैप और Google Search Console भी संभाला।',
    'Halima Fitness Club ek freelance client project hai. Visitors das coaching programmes compare karke goals aur preferred time ke saath WhatsApp enquiry bana sakte hain. Sanskar ne domain, Vercel, sitemap aur Google Search Console bhi handle kiya.',
  ],
  studio: [
    'Sanskar Studio uses a Python generator to build eleven linked pages from shared templates. Selecting a service prefills the topic on the enquiry form.',
    'Sanskar Studio में Python एक ही तरह के टेम्पलेट से ग्यारह जुड़े पेज बनाता है। सेवा चुनने पर फ़ॉर्म में उसी का विषय पहले से भर जाता है।',
    'Sanskar Studio mein Python generator shared templates se 11 linked pages banata hai. Service choose karne par enquiry form ka topic pehle se select ho jaata hai.',
  ],
  san3d: [
    'San3D is a demo storefront for 3D-printed products built with Next.js, React, TypeScript and Tailwind CSS. The demo bag persists in browser storage. Only when storage is blocked does it use session memory. It never reserves stock or submits an order.',
    'San3D थ्रीडी प्रिंटिंग का डेमो स्टोर है। इसमें Next.js, React, TypeScript और Tailwind CSS हैं। डेमो बैग ब्राउज़र में सेव होता है। स्टोरेज बंद होने पर बैग सिर्फ़ उसी सत्र तक रहता है। इससे ऑर्डर नहीं होता।',
    'San3D ek 3D printing demo store hai, Next.js, React, TypeScript aur Tailwind CSS se bana hai. Demo bag browser mein save rehta hai. Storage blocked ho toh sirf current session tak rehta hai. Koi order place nahi hota.',
  ],
  ai: [
    'At PixiePlot, Sanskar tests AI story and video generation and builds the screens and APIs around it. In FitSnap, a meal photo leads to food suggestions that the user reviews before saving.',
    'PixiePlot में संस्कार AI से कहानी और वीडियो बनाने की सुविधा जाँचते हैं और स्क्रीन व API पर काम करते हैं। FitSnap में यूज़र फ़ोटो से मिले सुझावों को जाँचकर ही भोजन दर्ज करते हैं।',
    'PixiePlot mein Sanskar AI story aur video generation test karte hain aur screens aur APIs banate hain. FitSnap mein photo se aaye food suggestions ko user save karne se pehle check karta hai.',
  ],
  automation: [
    'Sanskar prototypes workflows that capture enquiries, prepare WhatsApp follow-ups and update CRM records. He works with Next.js, Supabase, n8n and webhooks. The WhatsApp integration is a prototype with live testing pending.',
    'वे पूछताछ दर्ज करने, WhatsApp फ़ॉलो-अप तैयार करने और CRM रिकॉर्ड अपडेट करने के प्रोटोटाइप बनाते हैं। इसमें Next.js, Supabase, n8n और वेबहुक हैं। WhatsApp का लाइव परीक्षण अभी बाकी है।',
    'Woh enquiries capture karne, WhatsApp follow-ups taiyaar karne aur CRM records update karne ke prototypes banate hain. Next.js, Supabase, n8n aur webhooks use karte hain. WhatsApp ka live test abhi pending hai.',
  ],
  research: [
    'In 2026, Sanskar built a six-qubit classifier for medical images. He used Python and NumPy to extract patterns from the images, encoded them in Qiskit circuits and tested a hybrid quantum and classical approach on IBM Quantum hardware.',
    '2026 में संस्कार ने मेडिकल इमेज वर्गीकरण के लिए छह क्यूबिट का मॉडल बनाया। Python और NumPy से तस्वीरों के पैटर्न निकाले, उन्हें Qiskit सर्किट में डाला और IBM Quantum हार्डवेयर पर क्वांटम और पारंपरिक गणना को साथ में परखा।',
    '2026 mein Sanskar ne medical images classify karne ke liye six-qubit model banaya. Python aur NumPy se image patterns nikaal kar Qiskit circuits mein encode kiye aur IBM Quantum hardware par hybrid approach test ki.',
  ],
  results: [
    'In that IBM Quantum experiment, the six-qubit classifier labelled 24 of 30 test images correctly (80% accuracy). Its AUROC, a measure of how well it separated classes, was 0.8044. The sample was small and doesn’t establish clinical performance.',
    'उस प्रयोग में छह क्यूबिट वाले मॉडल ने 30 में से 24 तस्वीरें सही पहचानीं। सटीकता 80% और AUROC 0.8044 था। यह छोटा प्रयोग था। इससे चिकित्सकीय उपयोग की पुष्टि नहीं होती।',
    'IBM Quantum experiment mein 30 mein se 24 test images sahi classify hui. Accuracy 80% aur AUROC 0.8044 tha. Ye chhota experiment tha, clinical performance ka proof nahi.',
  ],
  award: [
    'Sanskar won first place at MRIIF’s Innovation in Action — Incubation Success Dialogue in March 2026. The entrepreneurship event focused on turning ideas into startups.',
    'मार्च 2026 में संस्कार ने MRIIF के Innovation in Action — Incubation Success Dialogue में पहला स्थान हासिल किया। यह कार्यक्रम विचारों को स्टार्टअप में बदलने पर था।',
    'March 2026 mein Sanskar ne MRIIF ke Innovation in Action — Incubation Success Dialogue mein first place jeeti. Event ka focus ideas ko startups mein badalna tha.',
  ],
  skills: [
    'He builds interfaces with React, Next.js, TypeScript and Tailwind CSS, APIs with Node.js and Express, and data layers with PostgreSQL and Supabase. His automation work uses Python, n8n and webhooks.',
    'वे इंटरफ़ेस के लिए React, Next.js, TypeScript व Tailwind CSS, API के लिए Node.js व Express और डेटा के लिए PostgreSQL व Supabase इस्तेमाल करते हैं। ऑटोमेशन में Python, n8n और वेबहुक काम आते हैं।',
    'Frontend mein React, Next.js, TypeScript aur Tailwind CSS, backend mein Node.js aur Express, data ke liye PostgreSQL aur Supabase. Automation ke liye Python, n8n aur webhooks use karte hain.',
  ],
  tools: [
    'His résumé lists TypeScript, JavaScript, Python, SQL, C, C++, HTML and CSS. His development tools include Git, GitHub, Vercel, Postman and Figma.',
    'उनके रेज़्यूमे में TypeScript, JavaScript, Python, SQL, C, C++, HTML और CSS हैं। वे Git, GitHub, Vercel, Postman और Figma भी इस्तेमाल करते हैं।',
    'Résumé mein TypeScript, JavaScript, Python, SQL, C, C++, HTML aur CSS listed hain. Tools mein Git, GitHub, Vercel, Postman aur Figma hain.',
  ],
  hire: [
    'Sanskar is interested in internships, full-time roles and freelance work. He brings experience building dashboards at PixiePlot and a coaching website for Halima Fitness Club. Share the role or project through Hire Me so he can confirm availability himself.',
    'संस्कार इंटर्नशिप, फुल-टाइम भूमिकाओं और फ़्रीलांस काम में रुचि रखते हैं। उन्होंने PixiePlot के डैशबोर्ड और Halima Fitness Club की वेबसाइट पर काम किया है। Hire Me से विवरण भेजें। वे खुद उपलब्धता की पुष्टि करेंगे।',
    'Sanskar internships, full-time roles aur freelance work mein interested hain. PixiePlot dashboards aur Halima Fitness Club ka client project unka experience dikhate hain. Hire Me par details bhejiye, availability woh khud confirm karenge.',
  ],
  website: [
    'For a website enquiry, start with who will visit, what they should do and which pages or integrations you need. Halima Fitness Club is a useful example of turning service browsing into a WhatsApp enquiry. Use Hire Me to outline your project.',
    'बताएँ कि वेबसाइट किसके लिए है, लोग उस पर क्या करेंगे और कौन से पेज या सुविधाएँ चाहिए। उदाहरण के लिए Halima Fitness Club में सेवा चुनकर WhatsApp संदेश तैयार होता है। Hire Me में अपना प्रोजेक्ट बताएँ।',
    'Website kis ke liye hai, visitors ko kya karna hai aur kaun se pages ya integrations chahiye? Halima Fitness Club iska ek example hai. Hire Me form par project brief share kar sakte hain.',
  ],
  terms: [
    'Only Sanskar can confirm a quote, start date or delivery schedule. Send a short brief with the pages, integrations and timing you have in mind through Hire Me.',
    'लागत, काम शुरू करने का समय और डिलीवरी सिर्फ़ संस्कार तय कर सकते हैं। Hire Me में अपने प्रोजेक्ट की ज़रूरतें और अपेक्षित समय बताएँ।',
    'Price, start date aur delivery timeline Sanskar hi confirm karenge. Hire Me form mein pages, features aur timing ka short brief bhejiye.',
  ],
  resume: [
    'Download Sanskar’s approved résumé below. It covers his experience, projects, education and research.',
    'नीचे संस्कार का रेज़्यूमे डाउनलोड करें। इसमें अनुभव, प्रोजेक्ट, शिक्षा और शोध हैं।',
    'Neeche Sanskar ka résumé download kar sakte hain. Ismein experience, projects, education aur research hain.',
  ],
  contact: [
    'Use Hire Me for a project or role, or connect through his public email or LinkedIn. I don’t share private phone numbers.',
    'काम के लिए Hire Me, सार्वजनिक ईमेल या LinkedIn से संपर्क करें। मैं निजी फ़ोन नंबर साझा नहीं करता।',
    'Hire Me, public email ya LinkedIn se contact kar sakte hain. Main private phone number share nahi karta.',
  ],
  theme: [
    'Use the button below to change the theme with the existing pull cord.',
    'नीचे दिए बटन से वेबसाइट की थीम बदलें।',
    'Neeche button se website ki theme badal sakte hain.',
  ],
  unknown: [
    'I don’t have verified information about that. I can help with Sanskar’s projects, experience, skills and research, or you can ask him directly.',
    'मेरे पास इस बारे में पक्की जानकारी नहीं है। मैं संस्कार के काम, अनुभव, कौशल और शोध के बारे में बता सकता हूँ।',
    'Is baare mein verified details nahi hain. Main Sanskar ke projects, experience, skills ya research bata sakta hoon.',
  ],
  intro: [
    'I’m Sanskar’s portfolio assistant. Try asking about a project, his experience or his research.',
    'मैं संस्कार का पोर्टफ़ोलियो सहायक हूँ। उनके प्रोजेक्ट, अनुभव या शोध के बारे में पूछें।',
    'Main Sanskar ka portfolio assistant hoon. Unke projects, experience ya research ke baare mein poochhiye.',
  ],
} as const;
export type Topic = keyof typeof facts;

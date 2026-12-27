import type { Project } from './projects';

export type Slide = {
  src?: string;
  file: string;
  alt: string;
  label: string;
  caption: string;
};
export type Study = {
  role: string;
  category: string;
  headline: string;
  intro: string;
  problem: string;
  solution: string;
  walkthrough: string;
  note: string;
  details: [string, string][];
  outcome: string;
  cover: Slide;
  phone?: Slide;
  steps: Slide[];
};

// Loaded only by the project routes. The door previews stay in the small projects module.
export const studies: Record<Project['slug'], Study> = {
  fitsnap: {
    role: 'Full-stack developer',
    category: 'Featured project',
    headline: 'From a photo to a food log',
    intro:
      'I built FitSnap so clients could start a food log with a photo and check each entry before sharing it with a coach.',
    problem:
      'A photo of rice doesn’t tell a coach how much someone ate or whether they weighed it before or after cooking.',
    solution:
      'I separated photo suggestions from saved entries. The client chooses a food, enters a portion and checks the nutrition estimate before saving the meal.',
    walkthrough: 'Follow one meal',
    note: 'Local screenshots use sample accounts and a simulated photo suggestion. This walkthrough does not analyse photos.',
    details: [
      [
        'The meal composer',
        'I combined photo suggestions, food searches and manual entry in one Next.js form. Changing the food or portion requires a fresh confirmation.',
      ],
      [
        'Food data and photo processing',
        'Sharp processes uploaded images. When configured, Gemini suggests food names. I normalised results from USDA FoodData Central and Open Food Facts so missing nutrient values stay unknown. Clients can also enter label values by hand.',
      ],
      [
        'Prisma and PostgreSQL',
        'For catalogue entries, the server fetches the food again and scales its nutrients to the confirmed portion. Prisma stores each item with its meal, source ID and portion in PostgreSQL.',
      ],
      [
        'Two views of one journal',
        'Clients see their daily nutrition and water intake. A linked coach can review the same food history and set targets for each client.',
      ],
    ],
    outcome:
      'Clients log each meal once. Their coach can compare the journal with nutrition targets without asking for a separate food diary.',
    cover: {
      file: 'journal',
      label: 'Food journal',
      alt: 'FitSnap food journal with a calorie ring, nutrient bars and a daily meal log',
      caption: 'A client’s day in the food journal.',
    },
    phone: {
      file: 'fit-phone',
      label: 'Mobile journal',
      alt: 'FitSnap daily nutrition summary on a phone',
      caption: 'The same journal on a smaller screen.',
    },
    steps: [
      {
        file: 'photo',
        label: 'Photo',
        alt: 'FitSnap photo entry with a bowl of rice and a suggested food',
        caption: 'The sample photo suggests rice as a search term. The journal is still unchanged.',
      },
      {
        file: 'food',
        label: 'Food',
        alt: 'Food library results for rice inside FitSnap',
        caption:
          'Choose the entry that matches the preparation. Cooked rice and dry rice have different values for the same weight.',
      },
      {
        file: 'portion',
        label: 'Portion',
        alt: 'The portion confirmation with measured amount and estimated nutrients',
        caption:
          'Enter the measured amount, check the unit and confirm the selection. The nutrient preview updates before the meal is saved.',
      },
      {
        file: 'saved',
        label: 'Saved meal',
        alt: 'A saved meal listed in the FitSnap food journal',
        caption: 'Saving the meal adds its food items to the journal and updates the day’s totals.',
      },
      {
        file: 'client',
        label: 'Client',
        alt: 'FitSnap client overview with personal progress and daily nutrition',
        caption: 'The client sees their own progress, nutrition and water intake in one place.',
      },
      {
        file: 'coach',
        label: 'Coach',
        alt: 'Coach dashboard listing sample clients and their activity',
        caption:
          'The coach starts with a list of clients and can open an individual record to review meals and targets.',
      },
    ],
  },
  'halima-fitness-club': {
    role: 'Freelance web developer',
    category: 'Client delivery',
    headline: 'Choosing a coaching programme',
    intro:
      'I built Halima Fitness Club’s website to help visitors compare ten coaching programmes and contact the coach on WhatsApp.',
    problem:
      'Someone looking for evening classes may know their schedule before they know which programme to choose.',
    solution:
      'I grouped programmes by goal and built a form that carries the visitor’s goal and preferred time into a WhatsApp draft.',
    walkthrough: 'From interest to enquiry',
    note: 'Archived client site. This sample uses a fictional enquiry and never opens WhatsApp or sends a message.',
    details: [
      [
        'Finding the right programme',
        'I built the site with React, TypeScript and Vite. Visitors can choose a goal to see a matching programme or browse the full directory. React Router loads the individual pages on demand.',
      ],
      [
        'From desktop to phone',
        'The directory adapts from five columns on wide screens to one below 600 pixels. Each description stays next to its consultation link.',
      ],
      [
        'Preparing a WhatsApp message',
        'The form checks the contact details and turns the selected goal, timing and optional notes into an encoded WhatsApp link. Visitors review the draft in WhatsApp and choose whether to send it.',
      ],
      [
        'Search and hosting',
        'I set up the domain, page titles, canonical URLs, sitemap and Google Search Console. A Vercel rewrite handles direct programme links while preserving the paths to images, scripts, robots.txt and the sitemap.',
      ],
    ],
    outcome:
      'I deployed the site on Vercel. Visitors could review their enquiry in WhatsApp and send it without retyping their goals or preferred time.',
    cover: {
      file: 'halima',
      label: 'Homepage',
      alt: 'Halima Fitness Club homepage with the coach, online programmes and a consultation link',
      caption: 'The client homepage, captured from the delivered source.',
    },
    steps: [
      {
        file: 'halima',
        label: 'Homepage',
        alt: 'Coaching homepage with links to programmes and consultation',
        caption: 'Visitors can go straight to the consultation or explore programmes first.',
      },
      {
        file: 'programs',
        label: 'Programmes',
        alt: 'Programme directory with ten online coaching options',
        caption: 'Start with a goal or browse all ten programmes. Each option opens a dedicated page.',
      },
    ],
  },
  'sanskar-studio': {
    role: 'Independent developer',
    category: 'Business website',
    headline: 'Eleven pages from one build',
    intro:
      'I wrote a Python generator for Sanskar Studio so I could edit a service description once and update every page that used it.',
    problem:
      'Visitors might look for restaurant marketing or go straight to web design. Both routes need consistent service details.',
    solution:
      'I defined services and industries in one Python file. A build script creates linked pages with shared navigation and enquiry forms.',
    walkthrough: 'Inside the page generator',
    note: 'These screenshots show the local output of build.py. Switching tabs illustrates the build without running Python in your browser.',
    details: [
      [
        'Content and templates',
        'I stored services, industries and frequently asked questions in content.py. In build.py, small functions render navigation, headings, forms and page sections. A loop assembles each service page and another builds the industry pages.',
      ],
      [
        'Keeping links in sync',
        'Each industry entry names related services. The build script uses their slugs to create links and generates section anchors from the same headings visitors see in the menu.',
      ],
      [
        'Static pages and enquiries',
        'A service link can preselect the enquiry topic. JavaScript checks the form and prepares an email. Visitors can copy the draft if they don’t have a mail app set up.',
      ],
    ],
    outcome:
      'The build produces four service pages, four industry pages and the home, about and contact pages. All eleven run on static hosting without a Python server.',
    cover: {
      file: 'studio',
      label: 'Homepage',
      alt: 'Sanskar Studio homepage with two reaching hands and a marketing services menu',
      caption: 'The business homepage built from the shared layout.',
    },
    phone: {
      file: 'studio-phone',
      label: 'Mobile homepage',
      alt: 'Sanskar Studio mobile homepage with compact navigation',
      caption: 'The homepage reflows around the headline on mobile.',
    },
    steps: [
      {
        file: 'service',
        label: 'Service',
        alt: 'Generated website design page with a list of included services',
        caption: 'A service record supplies the page title, introductory copy and what’s included.',
      },
      {
        file: 'industry',
        label: 'Industry',
        alt: 'Generated restaurant marketing page with relevant services',
        caption:
          'The restaurant page links back to related services. The same generator builds the other three industry pages.',
      },
      {
        file: 'enquiry',
        label: 'Enquiry',
        alt: 'Project enquiry form on the contact page with a sample business brief',
        caption:
          'The visitor can bring a service into the enquiry form, add a business goal and prepare an email draft.',
      },
    ],
  },
};

import type { Project } from './projects';

export type Slide = {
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
      'I built a nutrition journal where clients check what’s on their plate and coaches can follow along.',
    problem:
      'A photograph can suggest what’s in a bowl. It can’t tell a coach how much rice someone ate or how it was prepared.',
    solution:
      'I separated recognition from logging. A client picks the matching food, checks the portion and saves it. Both sides can then work from the same record.',
    walkthrough: 'Follow one meal',
    note: 'Local demo with sample accounts and a test photo suggestion.',
    details: [
      [
        'The meal composer',
        'I built a single Next.js form in TypeScript for photos, library searches and nutrition labels. Changing the food or quantity clears the confirmation so an old estimate can’t slip through.',
      ],
      [
        'Food data and photo processing',
        'Sharp processes uploads. Gemini suggests food names, then the client can search USDA FoodData Central or Open Food Facts. I normalise the two formats and leave missing optional nutrients unknown. Manual entry stays available if a lookup fails.',
      ],
      [
        'Prisma and PostgreSQL',
        'The server looks up the selected food again and scales its nutrients to the confirmed amount. Each MealLog owns its FoodItem rows. I keep the source ID and portion alongside the values, so a saved meal has a traceable origin.',
      ],
      [
        'Two views of one journal',
        'The client dashboard totals meals and water for the day. A coach–client connection links the coach’s targets to that client. The coach can open a client’s food history without asking them to send a second log.',
      ],
    ],
    outcome:
      'Clients can review a meal before it counts toward their day. Their coach can open the same food history and compare it with the targets they set.',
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
        caption:
          'Start with a photo of rice. The suggestion gives the search a starting point. Nothing has been saved yet.',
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
      'I built Halima Fitness Club’s website to help visitors compare online coaching options and ask about a suitable time on WhatsApp.',
    problem:
      'A visitor may know they want evening classes but have no idea which programme to ask for. The coach needs that context before the first conversation.',
    solution:
      'I organised the programmes around visitors’ goals and connected the consultation form to WhatsApp. The draft carries their preferred time and the reason they’re getting in touch.',
    walkthrough: 'From interest to enquiry',
    note: 'Archived client work. Hosting is paused. This preview never opens WhatsApp or sends a message.',
    details: [
      [
        'Finding the right programme',
        'I built the site with React, TypeScript and Vite. Visitors can choose a goal to see a matching programme or browse the full directory. React Router loads the individual pages on demand.',
      ],
      [
        'From desktop to phone',
        'The programme directory fits five columns across a wide screen. I reduced that to three, then two, then a single column below 600 pixels so the descriptions and consultation links stay together on a phone.',
      ],
      [
        'Preparing a WhatsApp message',
        'The form checks the contact details and turns the selected goal, timing and optional notes into an encoded WhatsApp link. Visitors review the draft in WhatsApp and choose whether to send it.',
      ],
      [
        'Search and hosting',
        'I configured page titles, canonical URLs and a sitemap for halimafitness.in. A Vercel rewrite serves the app for direct programme links while leaving assets, robots.txt and the sitemap available at their own paths. Hosting is currently paused.',
      ],
    ],
    outcome:
      'I delivered a responsive site with an index of ten coaching programmes, individual programme pages and a consultation form that prepares the first WhatsApp message.',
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
        caption:
          'Start with a goal or browse all ten programmes. Each option opens a dedicated page.',
      },
    ],
  },
  'sanskar-studio': {
    role: 'Independent developer',
    category: 'Business website',
    headline: 'Eleven pages from one build',
    intro:
      'I wrote a Python generator for my studio website so I could update a service once and reuse it across the site.',
    problem:
      'A restaurant owner might start with their industry. Someone who already needs a website starts with a service. Both paths need current information and a way to get in touch.',
    solution:
      'I put services and industries in a shared Python file. The build script turns those records into linked pages with the same navigation, page structure and enquiry form.',
    walkthrough: 'Inside the page generator',
    note: 'Screens captured from the HTML generated by running build.py locally.',
    details: [
      [
        'Content and templates',
        'I keep services, sectors and frequently asked questions in content.py. In build.py, small functions render navigation, headings, forms and page sections. A loop assembles each service page and another builds the industry pages.',
      ],
      [
        'Keeping links in sync',
        'Each industry entry names related services. The build script uses their slugs to create links, and generates section anchors from the same headings visitors see in the menu.',
      ],
      [
        'Static pages and enquiries',
        'The output is HTML, CSS and JavaScript. A service query parameter can preselect the enquiry topic. After validation, JavaScript prepares an email and shows a copyable draft in case the visitor has no email app configured.',
      ],
    ],
    outcome:
      'The build produces eleven linked HTML pages. Four describe services, four focus on industries and three cover the homepage, the studio and contact. The published files need no Python server.',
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

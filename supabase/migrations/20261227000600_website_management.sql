begin;
create table public.site_workspace (
 id boolean primary key default true check(id),
 version bigint not null default 1,
 updated_at timestamptz not null default now(),
 draft jsonb not null,
 published jsonb not null
);
create table public.site_live (
 id boolean primary key default true check(id),
 version bigint not null default 1,
 changed_at timestamptz not null default now(),
 content jsonb not null
);
create table public.site_history (
 version bigint primary key,
 created_at timestamptz not null default now(),
 action text not null,
 sections text[] not null,
 snapshot jsonb not null
);
create table public.site_files (
 id text primary key check(id ~ '^[a-f0-9]{64}\.(webp|pdf|mp4|webm)$'),
 bytes integer not null check(bytes between 1 and 8388608),
 name text not null check(length(name) between 1 and 160),
 kind text not null check(kind in ('image','pdf','video')),
 width int, height int, created_at timestamptz not null default now()
);
alter table public.site_workspace enable row level security;
alter table public.site_live enable row level security;
alter table public.site_history enable row level security;
alter table public.site_files enable row level security;
revoke all on public.site_workspace,public.site_live,public.site_history,public.site_files from public,anon,authenticated;
grant select on public.site_live to anon,authenticated;
grant select on public.site_workspace,public.site_history,public.site_files to authenticated;
grant insert on public.site_files to authenticated;
create policy site_live_read on public.site_live for select using(true);
create policy site_owner on public.site_workspace for select to authenticated using(journal_private.is_owner());
create policy history_owner on public.site_history for select to authenticated using(journal_private.is_owner());
create policy file_owner on public.site_files for select to authenticated using(journal_private.is_owner());
create policy file_create on public.site_files for insert to authenticated with check(journal_private.is_owner());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('site-private','site-private',false,8388608,array['image/webp','application/pdf','video/mp4','video/webm']);
create policy site_file_owner on storage.objects for select to authenticated using(bucket_id='site-private' and journal_private.is_owner());
create policy site_upload on storage.objects for insert to authenticated with check(bucket_id='site-private' and journal_private.is_owner() and name ~ '^[a-f0-9]{64}\.(webp|pdf|mp4|webm)$');
create policy site_active_files on storage.objects for select to anon using(
 bucket_id='site-private' and exists(select 1 from public.site_live l where (l.content->'media') @> jsonb_build_array(jsonb_build_object('file',storage.objects.name)))
);

-- One atomic compare-and-swap across content, file visibility and history.
create function public.save_site(expected bigint, changes jsonb, release jsonb, operation text)
returns bigint language plpgsql security definer set search_path='' as $$
declare current_row public.site_workspace; changed text[]; seq bigint;
begin
 if not journal_private.is_owner() then raise exception 'Denied' using errcode='42501'; end if;
 select * into current_row from public.site_workspace where id for update;
 if expected is distinct from current_row.version then return -1; end if;
 if operation not in ('draft','cancel','restore','publish','reset') or (release is not null)<>(operation='publish') or jsonb_typeof(changes)<>'object' or octet_length(changes::text)>1000000 then raise exception 'Invalid content'; end if;
 select array_agg(key order by key) into changed from jsonb_each(changes) where value is distinct from
 (case when operation='publish' then current_row.published else current_row.draft end)->key;
 if changed is null then return expected; end if;
 seq:=expected+1;
 update public.site_workspace set version=seq,updated_at=now(),draft=changes,
 published=case when operation='publish' then changes else published end where id;
 if operation='publish' then update public.site_live set content=release,version=seq,changed_at=now() where id; end if;
 insert into public.site_history(version,action,sections,snapshot) values(seq,operation,changed,changes);
 delete from public.site_history where version<seq-100 and version>1 and action='draft';
 return seq;
end $$;
revoke all on function public.save_site(bigint,jsonb,jsonb,text) from public,anon;
grant execute on function public.save_site(bigint,jsonb,jsonb,text) to authenticated;

-- Seed the previously approved public copy. No private article records or user IDs.
insert into public.site_workspace(draft,published) select doc,doc from (values($site${
 "home": [
  {
   "id": "home",
   "archived": "0",
   "name": "Sanskar Sharma",
   "role": "Full-stack Web Developer",
   "heading": "Hi, I’m Sanskar.",
   "intro": "I build",
   "phrases": "Full-stack apps\nClient websites\nAI workflows",
   "status": "Open to roles and freelance work",
   "city": "Faridabad, India",
   "hometown": "Patna, Bihar",
   "photo": "",
   "alt": "Sanskar Sharma in a charcoal suit and tie",
   "x": "50",
   "y": "50",
   "zoom": "100",
   "primary": "Hire Me",
   "primaryUrl": "",
   "secondary": "See My Work",
   "secondaryUrl": "#work",
   "download": "Download Resume"
  }
 ],
 "headings": [
  {
   "id": "headings",
   "archived": "0",
   "work": "Explore the work behind each door.",
   "hint": "Hover or focus to preview · Click to enter",
   "story": "Every step that shaped me.",
   "journal": "Things I write.",
   "summary": "I write about decisions behind my web apps, automation prototypes and quantum computing experiments.",
   "contact": "Have something in mind?",
   "invite": "Let’s build it together.",
   "message": "Hiring for an internship or full-time role? Tell me about your team. For freelance work, describe your website or the task you’d like to automate.",
   "status": "Available for opportunities"
  }
 ],
 "about": [
  {
   "id": "about",
   "archived": "0",
   "bio": "",
   "note": "I’m from Patna, Bihar. I study in Faridabad, Haryana, while interning at PixiePlot and working with freelance clients.",
   "visible": "1"
  }
 ],
 "projects": [
  {
   "id": "fitsnap",
   "archived": "0",
   "name": "FitSnap",
   "slug": "fitsnap",
   "label": "Web Apps",
   "finish": "fitsnap",
   "summary": "Nutrition journal for clients and coaches.",
   "highlights": "Photo-assisted meal logging\nCalorie and nutrient tracking\nCoach and client dashboards\nPortion confirmation\nFood search and label entry",
   "featured": "1",
   "visible": "1",
   "github": "https://github.com/sanskarcodespace/FitSnap",
   "live": "https://fit-snap-two.vercel.app/",
   "stack": "Next.js\nTypeScript\nPrisma\nPostgreSQL",
   "thumbnail": "",
   "category": "Featured project",
   "role": "Full-stack developer",
   "headline": "From a photo to a food log",
   "intro": "I built FitSnap so clients could start a food log with a photo and check each entry before sharing it with a coach.",
   "problem": "A photo of rice doesn’t tell a coach how much someone ate or whether they weighed it before or after cooking.",
   "solution": "I separated photo suggestions from saved entries. The client chooses a food, enters a portion and checks the nutrition estimate before saving the meal.",
   "responsibilities": "",
   "outcome": "Clients log each meal once. Their coach can compare the journal with nutrition targets without asking for a separate food diary.",
   "cta": "Discuss your web app",
   "seoTitle": "",
   "description": "FitSnap suggests foods from a photo. Clients confirm portions before saving a meal, and coaches review the journal and set nutrition targets.",
   "social": "",
   "canonical": ""
  },
  {
   "id": "halima-fitness-club",
   "archived": "0",
   "name": "Halima Fitness Club",
   "slug": "halima-fitness-club",
   "label": "Client Work",
   "finish": "halima-fitness-club",
   "summary": "Online coaching website with WhatsApp enquiries.",
   "highlights": "Fitness programme finder\nWhatsApp consultation enquiries\nTen coaching programmes\nCustom domain setup\nSitemap and Search Console",
   "featured": "1",
   "visible": "1",
   "github": "https://github.com/sanskarcodespace/Halima-fitness-club-2",
   "live": "",
   "stack": "React\nTypeScript\nVite\nVercel",
   "thumbnail": "",
   "category": "Client delivery",
   "role": "Freelance web developer",
   "headline": "Choosing a coaching programme",
   "intro": "I built Halima Fitness Club’s website to help visitors compare ten coaching programmes and contact the coach on WhatsApp.",
   "problem": "Someone looking for evening classes may know their schedule before they know which programme to choose.",
   "solution": "I grouped programmes by goal and built a form that carries the visitor’s goal and preferred time into a WhatsApp draft.",
   "responsibilities": "",
   "outcome": "I deployed the site on Vercel. Visitors could review their enquiry in WhatsApp and send it without retyping their goals or preferred time.",
   "cta": "Plan your coaching site",
   "seoTitle": "",
   "description": "I built and deployed Halima Fitness Club’s coaching website. Visitors could compare ten programmes and prepare a WhatsApp enquiry for the coach.",
   "social": "",
   "canonical": ""
  },
  {
   "id": "sanskar-studio",
   "archived": "0",
   "name": "Sanskar Studio",
   "slug": "sanskar-studio",
   "label": "Static Sites",
   "finish": "sanskar-studio",
   "summary": "Eleven linked pages generated with Python.",
   "highlights": "Automated page generation\nReusable page templates\nService and industry pages\nEmail and phone enquiries\nPrefilled enquiry topics",
   "featured": "1",
   "visible": "1",
   "github": "https://github.com/sanskarcodespace/digital-agency",
   "live": "",
   "stack": "Python\nHTML\nCSS\nJavaScript",
   "thumbnail": "",
   "category": "Business website",
   "role": "Independent developer",
   "headline": "Eleven pages from one build",
   "intro": "I wrote a Python generator for Sanskar Studio so I could edit a service description once and update every page that used it.",
   "problem": "Visitors might look for restaurant marketing or go straight to web design. Both routes need consistent service details.",
   "solution": "I defined services and industries in one Python file. A build script creates linked pages with shared navigation and enquiry forms.",
   "responsibilities": "",
   "outcome": "The build produces four service pages, four industry pages and the home, about and contact pages. All eleven run on static hosting without a Python server.",
   "cta": "Discuss your business site",
   "seoTitle": "",
   "description": "I wrote a Python generator for Sanskar Studio’s website. Shared templates kept service details consistent across eleven static pages.",
   "social": "",
   "canonical": ""
  }
 ],
 "blocks": [
  {
   "id": "fitsnap-0",
   "archived": "0",
   "project": "fitsnap",
   "type": "Detail",
   "title": "The meal composer",
   "body": "I combined photo suggestions, food searches and manual entry in one Next.js form. Changing the food or portion requires a fresh confirmation.",
   "image": "",
   "gallery": "",
   "video": "",
   "url": "",
   "visible": "1"
  },
  {
   "id": "fitsnap-1",
   "archived": "0",
   "project": "fitsnap",
   "type": "Detail",
   "title": "Food data and photo processing",
   "body": "Sharp processes uploaded images. When configured, Gemini suggests food names. I normalised results from USDA FoodData Central and Open Food Facts so missing nutrient values stay unknown. Clients can also enter label values by hand.",
   "image": "",
   "gallery": "",
   "video": "",
   "url": "",
   "visible": "1"
  },
  {
   "id": "fitsnap-2",
   "archived": "0",
   "project": "fitsnap",
   "type": "Detail",
   "title": "Prisma and PostgreSQL",
   "body": "For catalogue entries, the server fetches the food again and scales its nutrients to the confirmed portion. Prisma stores each item with its meal, source ID and portion in PostgreSQL.",
   "image": "",
   "gallery": "",
   "video": "",
   "url": "",
   "visible": "1"
  },
  {
   "id": "fitsnap-3",
   "archived": "0",
   "project": "fitsnap",
   "type": "Detail",
   "title": "Two views of one journal",
   "body": "Clients see their daily nutrition and water intake. A linked coach can review the same food history and set targets for each client.",
   "image": "",
   "gallery": "",
   "video": "",
   "url": "",
   "visible": "1"
  },
  {
   "id": "halima-fitness-club-0",
   "archived": "0",
   "project": "halima-fitness-club",
   "type": "Detail",
   "title": "Finding the right programme",
   "body": "I built the site with React, TypeScript and Vite. Visitors can choose a goal to see a matching programme or browse the full directory. React Router loads the individual pages on demand.",
   "image": "",
   "gallery": "",
   "video": "",
   "url": "",
   "visible": "1"
  },
  {
   "id": "halima-fitness-club-1",
   "archived": "0",
   "project": "halima-fitness-club",
   "type": "Detail",
   "title": "From desktop to phone",
   "body": "The directory adapts from five columns on wide screens to one below 600 pixels. Each description stays next to its consultation link.",
   "image": "",
   "gallery": "",
   "video": "",
   "url": "",
   "visible": "1"
  },
  {
   "id": "halima-fitness-club-2",
   "archived": "0",
   "project": "halima-fitness-club",
   "type": "Detail",
   "title": "Preparing a WhatsApp message",
   "body": "The form checks the contact details and turns the selected goal, timing and optional notes into an encoded WhatsApp link. Visitors review the draft in WhatsApp and choose whether to send it.",
   "image": "",
   "gallery": "",
   "video": "",
   "url": "",
   "visible": "1"
  },
  {
   "id": "halima-fitness-club-3",
   "archived": "0",
   "project": "halima-fitness-club",
   "type": "Detail",
   "title": "Search and hosting",
   "body": "I set up the domain, page titles, canonical URLs, sitemap and Google Search Console. A Vercel rewrite handles direct programme links while preserving the paths to images, scripts, robots.txt and the sitemap.",
   "image": "",
   "gallery": "",
   "video": "",
   "url": "",
   "visible": "1"
  },
  {
   "id": "sanskar-studio-0",
   "archived": "0",
   "project": "sanskar-studio",
   "type": "Detail",
   "title": "Content and templates",
   "body": "I stored services, industries and frequently asked questions in content.py. In build.py, small functions render navigation, headings, forms and page sections. A loop assembles each service page and another builds the industry pages.",
   "image": "",
   "gallery": "",
   "video": "",
   "url": "",
   "visible": "1"
  },
  {
   "id": "sanskar-studio-1",
   "archived": "0",
   "project": "sanskar-studio",
   "type": "Detail",
   "title": "Keeping links in sync",
   "body": "Each industry entry names related services. The build script uses their slugs to create links and generates section anchors from the same headings visitors see in the menu.",
   "image": "",
   "gallery": "",
   "video": "",
   "url": "",
   "visible": "1"
  },
  {
   "id": "sanskar-studio-2",
   "archived": "0",
   "project": "sanskar-studio",
   "type": "Detail",
   "title": "Static pages and enquiries",
   "body": "A service link can preselect the enquiry topic. JavaScript checks the form and prepares an email. Visitors can copy the draft if they don’t have a mail app set up.",
   "image": "",
   "gallery": "",
   "video": "",
   "url": "",
   "visible": "1"
  }
 ],
 "story": [
  {
   "id": "pixie",
   "archived": "0",
   "title": "Product Development Intern",
   "org": "PixiePlot Private Limited",
   "type": "Internship",
   "start": "2026-04",
   "end": "",
   "current": "1",
   "expected": "0",
   "location": "",
   "description": "",
   "points": "I work on an AI storytelling app for children.\nI build sign-in screens, dashboards and the REST API features behind them.\nI test story and video generation, report bugs and refine the interface.",
   "tools": "",
   "logo": "",
   "url": "",
   "certificate": "",
   "project": "",
   "visible": "1"
  },
  {
   "id": "freelance",
   "archived": "0",
   "title": "Freelance Web Developer & Automation Builder",
   "org": "Independent",
   "type": "Freelance",
   "start": "2026",
   "end": "",
   "current": "1",
   "expected": "0",
   "location": "",
   "description": "",
   "points": "I build client websites and handle hosting, domain setup and technical SEO.\nI built and deployed Halima Fitness Club’s coaching site with a WhatsApp enquiry form.\nI also prototype workflows that capture enquiries, draft WhatsApp follow-ups and update CRM records.",
   "tools": "",
   "logo": "",
   "url": "",
   "certificate": "",
   "project": "halima-fitness-club",
   "visible": "1"
  },
  {
   "id": "quantum-research",
   "archived": "0",
   "title": "Quantum Computing Research Project",
   "org": "Quantum-Based Medical Image Classification",
   "type": "Research",
   "start": "2026",
   "end": "",
   "current": "0",
   "expected": "0",
   "location": "",
   "description": "",
   "points": "I used Python and NumPy to extract spatial and spectral features from medical images.\nI built a six-qubit classifier in Qiskit and ran it on IBM Quantum hardware.\nOn a small test set, the model classified 24 of 30 images correctly (80% accuracy, AUROC 0.8044).",
   "tools": "",
   "logo": "",
   "url": "",
   "certificate": "",
   "project": "",
   "visible": "1"
  },
  {
   "id": "mriif",
   "archived": "0",
   "title": "First place at MRIIF",
   "org": "Innovation in Action — Incubation Success Dialogue",
   "type": "Award",
   "start": "2026-03",
   "end": "",
   "current": "0",
   "expected": "0",
   "location": "",
   "description": "",
   "points": "The entrepreneurship event focused on turning early ideas into startups.",
   "tools": "",
   "logo": "",
   "url": "",
   "certificate": "",
   "project": "",
   "visible": "1"
  },
  {
   "id": "education",
   "archived": "0",
   "title": "Bachelor of Technology (B.Tech)",
   "org": "Computer Science and Engineering",
   "type": "Education",
   "start": "2025",
   "end": "2029",
   "current": "0",
   "expected": "1",
   "location": "",
   "description": "",
   "points": "I study at Manav Rachna International Institute of Research and Studies in Faridabad, India.\nMy coursework includes data structures, object-oriented programming and databases.",
   "tools": "",
   "logo": "",
   "url": "",
   "certificate": "",
   "project": "",
   "visible": "1"
  }
 ],
 "card": [
  {
   "id": "card",
   "archived": "0",
   "bio": "As a PixiePlot intern, I build dashboards and APIs. My freelance work includes client websites and CRM automation prototypes.",
   "toolkit": "React · Next.js · TypeScript\nPostgreSQL · n8n · Webhooks",
   "photo": "",
   "alt": "Sanskar Sharma in a charcoal suit and tie",
   "x": "50",
   "y": "50",
   "zoom": "100",
   "location": "India",
   "mode": "Remote",
   "availability": "Open to opportunities",
   "workLabel": "View Projects",
   "workLink": "",
   "github": "",
   "linkedin": ""
  }
 ],
 "skills": [
  {
   "id": "skill-0",
   "archived": "0",
   "name": "Full-stack development",
   "proof": "FitSnap",
   "items": "React, Next.js, TypeScript, Tailwind CSS, Node.js, Express, REST APIs",
   "project": "fitsnap",
   "icon": "",
   "featured": "1",
   "visible": "1"
  },
  {
   "id": "skill-1",
   "archived": "0",
   "name": "Client websites",
   "proof": "Halima Fitness Club",
   "items": "React, TypeScript, Vite, Vercel",
   "project": "halima-fitness-club",
   "icon": "",
   "featured": "1",
   "visible": "1"
  },
  {
   "id": "skill-2",
   "archived": "0",
   "name": "Automation",
   "proof": "n8n & webhooks",
   "items": "Python, n8n, webhooks, WhatsApp API",
   "project": "",
   "icon": "",
   "featured": "1",
   "visible": "1"
  },
  {
   "id": "skill-3",
   "archived": "0",
   "name": "Database",
   "proof": "PostgreSQL",
   "items": "PostgreSQL, Supabase, Prisma",
   "project": "",
   "icon": "",
   "featured": "1",
   "visible": "1"
  },
  {
   "id": "skill-4",
   "archived": "0",
   "name": "Languages",
   "proof": "",
   "items": "TypeScript, JavaScript, Python, SQL, C, C++, HTML, CSS",
   "project": "",
   "icon": "",
   "featured": "0",
   "visible": "1"
  },
  {
   "id": "skill-5",
   "archived": "0",
   "name": "Tools",
   "proof": "",
   "items": "Git, GitHub, Vercel, Postman, Figma",
   "project": "",
   "icon": "",
   "featured": "0",
   "visible": "1"
  }
 ],
 "certificates": [],
 "services": [],
 "testimonials": [],
 "contact": [
  {
   "id": "contact",
   "archived": "0",
   "email": "sanskarsharma0310@gmail.com",
   "showEmail": "1",
   "phone": "",
   "showPhone": "0",
   "whatsapp": "",
   "showWhatsapp": "0",
   "github": "https://github.com/sanskarcodespace",
   "showGithub": "1",
   "linkedin": "https://www.linkedin.com/in/sanskarsharma/",
   "showLinkedin": "1",
   "instagram": "",
   "showInstagram": "0",
   "zone": "Asia/Kolkata",
   "showLocation": "1",
   "availability": "Open to roles and freelance work"
  }
 ],
 "socials": [],
 "forms": [
  {
   "id": "form-0",
   "archived": "0",
   "name": "Internship opportunity",
   "kind": "Internship opportunity",
   "subject": "Internship Opportunity",
   "intro": "",
   "recipient": "",
   "visible": "1"
  },
  {
   "id": "form-1",
   "archived": "0",
   "name": "Full-time opportunity",
   "kind": "Full-time opportunity",
   "subject": "Full-Time Opportunity",
   "intro": "",
   "recipient": "",
   "visible": "1"
  },
  {
   "id": "form-2",
   "archived": "0",
   "name": "Freelance project",
   "kind": "Freelance project",
   "subject": "Freelance Project Enquiry",
   "intro": "",
   "recipient": "",
   "visible": "1"
  },
  {
   "id": "form-3",
   "archived": "0",
   "name": "General enquiry",
   "kind": "General enquiry",
   "subject": "General Enquiry",
   "intro": "",
   "recipient": "",
   "visible": "1"
  }
 ],
 "questions": [
  {
   "id": "role",
   "archived": "0",
   "title": "Which role are you hiring for?",
   "options": "Full Stack Developer\nFrontend Developer\nBackend Developer\nAI and Automation Developer\nOther"
  },
  {
   "id": "arrangement",
   "archived": "0",
   "title": "Where would I work?",
   "options": "Remote\nOn-site\nHybrid\nFlexible"
  },
  {
   "id": "start",
   "archived": "0",
   "title": "When would you like me to start?",
   "options": "Immediately\nWithin a month\nWithin three months\nFlexible"
  },
  {
   "id": "services",
   "archived": "0",
   "title": "What would you like me to build?",
   "options": "Business website\nFull-stack web application\nLanding page\nWhatsApp automation\nCRM integration\nAI integration\nBackend and API development\nSomething else"
  },
  {
   "id": "budget",
   "archived": "0",
   "title": "What is your estimated budget?",
   "options": "Under ₹5,000\n₹5,000 – ₹15,000\n₹15,000 – ₹30,000\n₹30,000 – ₹50,000\n₹50,000+\nLet’s discuss"
  },
  {
   "id": "timeline",
   "archived": "0",
   "title": "When would you like to start?",
   "options": "As soon as possible\nWithin a month\nWithin three months\nJust exploring"
  },
  {
   "id": "client",
   "archived": "0",
   "title": "Who is this project for?",
   "options": "Established business\nStartup\nAgency\nPersonal project\nOther"
  }
 ],
 "nav": [
  {
   "id": "nav",
   "archived": "0",
   "home": "Home",
   "story": "My Story",
   "contact": "Contact",
   "articles": "Articles",
   "footer": "Designed and built with Next.js.",
   "layout": "Original",
   "work": "Work",
   "connect": "Connect",
   "links": "Navigation"
  }
 ],
 "links": [],
 "resume": [
  {
   "id": "resume",
   "archived": "0",
   "file": "",
   "name": "Sanskar-Sharma-Resume.pdf"
  }
 ],
 "theme": [
  {
   "id": "theme",
   "archived": "0",
   "preset": "Original",
   "accent": "",
   "night": "",
   "theme": "Light",
   "motion": "Original",
   "loading": "Opening up the work",
   "strap": "Web · Apps · Automation",
   "favicon": "",
   "art": ""
  }
 ],
 "sections": [
  {
   "id": "work",
   "archived": "0",
   "visible": "1"
  },
  {
   "id": "story",
   "archived": "0",
   "visible": "1"
  },
  {
   "id": "articles",
   "archived": "0",
   "visible": "1"
  },
  {
   "id": "services",
   "archived": "0",
   "visible": "0"
  },
  {
   "id": "testimonials",
   "archived": "0",
   "visible": "0"
  },
  {
   "id": "certificates",
   "archived": "0",
   "visible": "0"
  },
  {
   "id": "contact",
   "archived": "0",
   "visible": "1"
  }
 ],
 "ai": [
  {
   "id": "ai",
   "archived": "0",
   "intro": "Ask about his internship at PixiePlot, freelance work, projects or research.",
   "questions": "Tell me about Sanskar\nShow me his projects\nWhat are his technical skills?\nTell me about his experience\nExplain his quantum research\nI want to hire him\nDownload his résumé",
   "facts": "",
   "tone": "Concise",
   "language": "Automatic",
   "fallback": "",
   "enabled": "1",
   "model": "1",
   "limit": "80",
   "experience": "1",
   "skills": "1",
   "projects": "1",
   "services": "1",
   "certificates": "1",
   "articles": "1"
  }
 ],
 "faq": [],
 "seo": [
  {
   "id": "seo",
   "archived": "0",
   "seoTitle": "",
   "description": "Sanskar Sharma is a full-stack web developer in Faridabad. He interns at PixiePlot and builds client websites and automation workflows as a freelancer.",
   "social": "",
   "canonical": "",
   "author": "",
   "jobTitle": "",
   "index": "1",
   "journalTitle": "",
   "journalDesc": ""
  }
 ],
 "redirects": [],
 "media": []
}$site$::jsonb)) v(doc);
insert into public.site_live(content) values($site${"home":[{"id":"home","archived":"0","name":"Sanskar Sharma","role":"Full-stack Web Developer","heading":"Hi, I’m Sanskar.","intro":"I build","phrases":"Full-stack apps\nClient websites\nAI workflows","status":"Open to roles and freelance work","city":"Faridabad, India","hometown":"Patna, Bihar","photo":"","alt":"Sanskar Sharma in a charcoal suit and tie","x":"50","y":"50","zoom":"100","primary":"Hire Me","primaryUrl":"","secondary":"See My Work","secondaryUrl":"#work","download":"Download Resume"}],"headings":[{"id":"headings","archived":"0","work":"Explore the work behind each door.","hint":"Hover or focus to preview · Click to enter","story":"Every step that shaped me.","journal":"Things I write.","summary":"I write about decisions behind my web apps, automation prototypes and quantum computing experiments.","contact":"Have something in mind?","invite":"Let’s build it together.","message":"Hiring for an internship or full-time role? Tell me about your team. For freelance work, describe your website or the task you’d like to automate.","status":"Available for opportunities"}],"about":[{"id":"about","archived":"0","bio":"","note":"I’m from Patna, Bihar. I study in Faridabad, Haryana, while interning at PixiePlot and working with freelance clients.","visible":"1"}],"projects":[{"id":"fitsnap","archived":"0","name":"FitSnap","slug":"fitsnap","label":"Web Apps","finish":"fitsnap","summary":"Nutrition journal for clients and coaches.","highlights":"Photo-assisted meal logging\nCalorie and nutrient tracking\nCoach and client dashboards\nPortion confirmation\nFood search and label entry","featured":"1","visible":"1","github":"https://github.com/sanskarcodespace/FitSnap","live":"https://fit-snap-two.vercel.app/","stack":"Next.js\nTypeScript\nPrisma\nPostgreSQL","thumbnail":"","category":"Featured project","role":"Full-stack developer","headline":"From a photo to a food log","intro":"I built FitSnap so clients could start a food log with a photo and check each entry before sharing it with a coach.","problem":"A photo of rice doesn’t tell a coach how much someone ate or whether they weighed it before or after cooking.","solution":"I separated photo suggestions from saved entries. The client chooses a food, enters a portion and checks the nutrition estimate before saving the meal.","responsibilities":"","outcome":"Clients log each meal once. Their coach can compare the journal with nutrition targets without asking for a separate food diary.","cta":"Discuss your web app","seoTitle":"","description":"FitSnap suggests foods from a photo. Clients confirm portions before saving a meal, and coaches review the journal and set nutrition targets.","social":"","canonical":""},{"id":"halima-fitness-club","archived":"0","name":"Halima Fitness Club","slug":"halima-fitness-club","label":"Client Work","finish":"halima-fitness-club","summary":"Online coaching website with WhatsApp enquiries.","highlights":"Fitness programme finder\nWhatsApp consultation enquiries\nTen coaching programmes\nCustom domain setup\nSitemap and Search Console","featured":"1","visible":"1","github":"https://github.com/sanskarcodespace/Halima-fitness-club-2","live":"","stack":"React\nTypeScript\nVite\nVercel","thumbnail":"","category":"Client delivery","role":"Freelance web developer","headline":"Choosing a coaching programme","intro":"I built Halima Fitness Club’s website to help visitors compare ten coaching programmes and contact the coach on WhatsApp.","problem":"Someone looking for evening classes may know their schedule before they know which programme to choose.","solution":"I grouped programmes by goal and built a form that carries the visitor’s goal and preferred time into a WhatsApp draft.","responsibilities":"","outcome":"I deployed the site on Vercel. Visitors could review their enquiry in WhatsApp and send it without retyping their goals or preferred time.","cta":"Plan your coaching site","seoTitle":"","description":"I built and deployed Halima Fitness Club’s coaching website. Visitors could compare ten programmes and prepare a WhatsApp enquiry for the coach.","social":"","canonical":""},{"id":"sanskar-studio","archived":"0","name":"Sanskar Studio","slug":"sanskar-studio","label":"Static Sites","finish":"sanskar-studio","summary":"Eleven linked pages generated with Python.","highlights":"Automated page generation\nReusable page templates\nService and industry pages\nEmail and phone enquiries\nPrefilled enquiry topics","featured":"1","visible":"1","github":"https://github.com/sanskarcodespace/digital-agency","live":"","stack":"Python\nHTML\nCSS\nJavaScript","thumbnail":"","category":"Business website","role":"Independent developer","headline":"Eleven pages from one build","intro":"I wrote a Python generator for Sanskar Studio so I could edit a service description once and update every page that used it.","problem":"Visitors might look for restaurant marketing or go straight to web design. Both routes need consistent service details.","solution":"I defined services and industries in one Python file. A build script creates linked pages with shared navigation and enquiry forms.","responsibilities":"","outcome":"The build produces four service pages, four industry pages and the home, about and contact pages. All eleven run on static hosting without a Python server.","cta":"Discuss your business site","seoTitle":"","description":"I wrote a Python generator for Sanskar Studio’s website. Shared templates kept service details consistent across eleven static pages.","social":"","canonical":""}],"blocks":[{"id":"fitsnap-0","archived":"0","project":"fitsnap","type":"Detail","title":"The meal composer","body":"I combined photo suggestions, food searches and manual entry in one Next.js form. Changing the food or portion requires a fresh confirmation.","image":"","gallery":"","video":"","url":"","visible":"1"},{"id":"fitsnap-1","archived":"0","project":"fitsnap","type":"Detail","title":"Food data and photo processing","body":"Sharp processes uploaded images. When configured, Gemini suggests food names. I normalised results from USDA FoodData Central and Open Food Facts so missing nutrient values stay unknown. Clients can also enter label values by hand.","image":"","gallery":"","video":"","url":"","visible":"1"},{"id":"fitsnap-2","archived":"0","project":"fitsnap","type":"Detail","title":"Prisma and PostgreSQL","body":"For catalogue entries, the server fetches the food again and scales its nutrients to the confirmed portion. Prisma stores each item with its meal, source ID and portion in PostgreSQL.","image":"","gallery":"","video":"","url":"","visible":"1"},{"id":"fitsnap-3","archived":"0","project":"fitsnap","type":"Detail","title":"Two views of one journal","body":"Clients see their daily nutrition and water intake. A linked coach can review the same food history and set targets for each client.","image":"","gallery":"","video":"","url":"","visible":"1"},{"id":"halima-fitness-club-0","archived":"0","project":"halima-fitness-club","type":"Detail","title":"Finding the right programme","body":"I built the site with React, TypeScript and Vite. Visitors can choose a goal to see a matching programme or browse the full directory. React Router loads the individual pages on demand.","image":"","gallery":"","video":"","url":"","visible":"1"},{"id":"halima-fitness-club-1","archived":"0","project":"halima-fitness-club","type":"Detail","title":"From desktop to phone","body":"The directory adapts from five columns on wide screens to one below 600 pixels. Each description stays next to its consultation link.","image":"","gallery":"","video":"","url":"","visible":"1"},{"id":"halima-fitness-club-2","archived":"0","project":"halima-fitness-club","type":"Detail","title":"Preparing a WhatsApp message","body":"The form checks the contact details and turns the selected goal, timing and optional notes into an encoded WhatsApp link. Visitors review the draft in WhatsApp and choose whether to send it.","image":"","gallery":"","video":"","url":"","visible":"1"},{"id":"halima-fitness-club-3","archived":"0","project":"halima-fitness-club","type":"Detail","title":"Search and hosting","body":"I set up the domain, page titles, canonical URLs, sitemap and Google Search Console. A Vercel rewrite handles direct programme links while preserving the paths to images, scripts, robots.txt and the sitemap.","image":"","gallery":"","video":"","url":"","visible":"1"},{"id":"sanskar-studio-0","archived":"0","project":"sanskar-studio","type":"Detail","title":"Content and templates","body":"I stored services, industries and frequently asked questions in content.py. In build.py, small functions render navigation, headings, forms and page sections. A loop assembles each service page and another builds the industry pages.","image":"","gallery":"","video":"","url":"","visible":"1"},{"id":"sanskar-studio-1","archived":"0","project":"sanskar-studio","type":"Detail","title":"Keeping links in sync","body":"Each industry entry names related services. The build script uses their slugs to create links and generates section anchors from the same headings visitors see in the menu.","image":"","gallery":"","video":"","url":"","visible":"1"},{"id":"sanskar-studio-2","archived":"0","project":"sanskar-studio","type":"Detail","title":"Static pages and enquiries","body":"A service link can preselect the enquiry topic. JavaScript checks the form and prepares an email. Visitors can copy the draft if they don’t have a mail app set up.","image":"","gallery":"","video":"","url":"","visible":"1"}],"story":[{"id":"pixie","archived":"0","title":"Product Development Intern","org":"PixiePlot Private Limited","type":"Internship","start":"2026-04","end":"","current":"1","expected":"0","location":"","description":"","points":"I work on an AI storytelling app for children.\nI build sign-in screens, dashboards and the REST API features behind them.\nI test story and video generation, report bugs and refine the interface.","tools":"","logo":"","url":"","certificate":"","project":"","visible":"1"},{"id":"freelance","archived":"0","title":"Freelance Web Developer & Automation Builder","org":"Independent","type":"Freelance","start":"2026","end":"","current":"1","expected":"0","location":"","description":"","points":"I build client websites and handle hosting, domain setup and technical SEO.\nI built and deployed Halima Fitness Club’s coaching site with a WhatsApp enquiry form.\nI also prototype workflows that capture enquiries, draft WhatsApp follow-ups and update CRM records.","tools":"","logo":"","url":"","certificate":"","project":"halima-fitness-club","visible":"1"},{"id":"quantum-research","archived":"0","title":"Quantum Computing Research Project","org":"Quantum-Based Medical Image Classification","type":"Research","start":"2026","end":"","current":"0","expected":"0","location":"","description":"","points":"I used Python and NumPy to extract spatial and spectral features from medical images.\nI built a six-qubit classifier in Qiskit and ran it on IBM Quantum hardware.\nOn a small test set, the model classified 24 of 30 images correctly (80% accuracy, AUROC 0.8044).","tools":"","logo":"","url":"","certificate":"","project":"","visible":"1"},{"id":"mriif","archived":"0","title":"First place at MRIIF","org":"Innovation in Action — Incubation Success Dialogue","type":"Award","start":"2026-03","end":"","current":"0","expected":"0","location":"","description":"","points":"The entrepreneurship event focused on turning early ideas into startups.","tools":"","logo":"","url":"","certificate":"","project":"","visible":"1"},{"id":"education","archived":"0","title":"Bachelor of Technology (B.Tech)","org":"Computer Science and Engineering","type":"Education","start":"2025","end":"2029","current":"0","expected":"1","location":"","description":"","points":"I study at Manav Rachna International Institute of Research and Studies in Faridabad, India.\nMy coursework includes data structures, object-oriented programming and databases.","tools":"","logo":"","url":"","certificate":"","project":"","visible":"1"}],"card":[{"id":"card","archived":"0","bio":"As a PixiePlot intern, I build dashboards and APIs. My freelance work includes client websites and CRM automation prototypes.","toolkit":"React · Next.js · TypeScript\nPostgreSQL · n8n · Webhooks","photo":"","alt":"Sanskar Sharma in a charcoal suit and tie","x":"50","y":"50","zoom":"100","location":"India","mode":"Remote","availability":"Open to opportunities","workLabel":"View Projects","workLink":"","github":"","linkedin":""}],"skills":[{"id":"skill-0","archived":"0","name":"Full-stack development","proof":"FitSnap","items":"React, Next.js, TypeScript, Tailwind CSS, Node.js, Express, REST APIs","project":"fitsnap","icon":"","featured":"1","visible":"1"},{"id":"skill-1","archived":"0","name":"Client websites","proof":"Halima Fitness Club","items":"React, TypeScript, Vite, Vercel","project":"halima-fitness-club","icon":"","featured":"1","visible":"1"},{"id":"skill-2","archived":"0","name":"Automation","proof":"n8n & webhooks","items":"Python, n8n, webhooks, WhatsApp API","project":"","icon":"","featured":"1","visible":"1"},{"id":"skill-3","archived":"0","name":"Database","proof":"PostgreSQL","items":"PostgreSQL, Supabase, Prisma","project":"","icon":"","featured":"1","visible":"1"},{"id":"skill-4","archived":"0","name":"Languages","proof":"","items":"TypeScript, JavaScript, Python, SQL, C, C++, HTML, CSS","project":"","icon":"","featured":"0","visible":"1"},{"id":"skill-5","archived":"0","name":"Tools","proof":"","items":"Git, GitHub, Vercel, Postman, Figma","project":"","icon":"","featured":"0","visible":"1"}],"certificates":[],"services":[],"testimonials":[],"contact":[{"id":"contact","archived":"0","email":"sanskarsharma0310@gmail.com","showEmail":"1","phone":"","showPhone":"0","whatsapp":"","showWhatsapp":"0","github":"https://github.com/sanskarcodespace","showGithub":"1","linkedin":"https://www.linkedin.com/in/sanskarsharma/","showLinkedin":"1","instagram":"","showInstagram":"0","zone":"Asia/Kolkata","showLocation":"1","availability":"Open to roles and freelance work"}],"socials":[],"forms":[{"id":"form-0","archived":"0","name":"Internship opportunity","kind":"Internship opportunity","subject":"Internship Opportunity","intro":"","recipient":"","visible":"1"},{"id":"form-1","archived":"0","name":"Full-time opportunity","kind":"Full-time opportunity","subject":"Full-Time Opportunity","intro":"","recipient":"","visible":"1"},{"id":"form-2","archived":"0","name":"Freelance project","kind":"Freelance project","subject":"Freelance Project Enquiry","intro":"","recipient":"","visible":"1"},{"id":"form-3","archived":"0","name":"General enquiry","kind":"General enquiry","subject":"General Enquiry","intro":"","recipient":"","visible":"1"}],"questions":[{"id":"role","archived":"0","title":"Which role are you hiring for?","options":"Full Stack Developer\nFrontend Developer\nBackend Developer\nAI and Automation Developer\nOther"},{"id":"arrangement","archived":"0","title":"Where would I work?","options":"Remote\nOn-site\nHybrid\nFlexible"},{"id":"start","archived":"0","title":"When would you like me to start?","options":"Immediately\nWithin a month\nWithin three months\nFlexible"},{"id":"services","archived":"0","title":"What would you like me to build?","options":"Business website\nFull-stack web application\nLanding page\nWhatsApp automation\nCRM integration\nAI integration\nBackend and API development\nSomething else"},{"id":"budget","archived":"0","title":"What is your estimated budget?","options":"Under ₹5,000\n₹5,000 – ₹15,000\n₹15,000 – ₹30,000\n₹30,000 – ₹50,000\n₹50,000+\nLet’s discuss"},{"id":"timeline","archived":"0","title":"When would you like to start?","options":"As soon as possible\nWithin a month\nWithin three months\nJust exploring"},{"id":"client","archived":"0","title":"Who is this project for?","options":"Established business\nStartup\nAgency\nPersonal project\nOther"}],"nav":[{"id":"nav","archived":"0","home":"Home","story":"My Story","contact":"Contact","articles":"Articles","footer":"Designed and built with Next.js.","layout":"Original","work":"Work","connect":"Connect","links":"Navigation"}],"links":[],"resume":[{"id":"resume","archived":"0","file":"","name":"Sanskar-Sharma-Resume.pdf"}],"theme":[{"id":"theme","archived":"0","preset":"Original","accent":"","night":"","theme":"Light","motion":"Original","loading":"Opening up the work","strap":"Web · Apps · Automation","favicon":"","art":""}],"sections":[{"id":"work","archived":"0","visible":"1"},{"id":"story","archived":"0","visible":"1"},{"id":"articles","archived":"0","visible":"1"},{"id":"contact","archived":"0","visible":"1"}],"ai":[{"id":"ai","archived":"0","intro":"Ask about his internship at PixiePlot, freelance work, projects or research.","questions":"Tell me about Sanskar\nShow me his projects\nWhat are his technical skills?\nTell me about his experience\nExplain his quantum research\nI want to hire him\nDownload his résumé","facts":"","tone":"Concise","language":"Automatic","fallback":"","enabled":"1","model":"1","limit":"80","experience":"1","skills":"1","projects":"1","services":"1","certificates":"1","articles":"1"}],"faq":[],"seo":[{"id":"seo","archived":"0","seoTitle":"","description":"Sanskar Sharma is a full-stack web developer in Faridabad. He interns at PixiePlot and builds client websites and automation workflows as a freelancer.","social":"","canonical":"","author":"","jobTitle":"","index":"1","journalTitle":"","journalDesc":""}],"redirects":[],"media":[]}$site$::jsonb);
insert into public.site_history(version,action,sections,snapshot) select 1,'initial',array['Original website'],draft from public.site_workspace;
notify pgrst,'reload schema';
commit;

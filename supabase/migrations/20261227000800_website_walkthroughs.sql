-- Fixed slots preserve each interactive study's step order and behaviour.
begin;
do $$
declare
 slots jsonb := $content${
 "tours": [
  {
   "id": "fitsnap--tour",
   "archived": "0",
   "title": "Follow one meal",
   "note": "Local screenshots use sample accounts and a simulated photo suggestion. This walkthrough does not analyse photos."
  },
  {
   "id": "halima-fitness-club--tour",
   "archived": "0",
   "title": "From interest to enquiry",
   "note": "Archived client site. This sample uses a fictional enquiry and never opens WhatsApp or sends a message."
  },
  {
   "id": "sanskar-studio--tour",
   "archived": "0",
   "title": "Inside the page generator",
   "note": "These screenshots show the local output of build.py. Switching tabs illustrates the build without running Python in your browser."
  }
 ],
 "slides": [
  {
   "id": "fitsnap--0",
   "archived": "0",
   "title": "Photo",
   "caption": "The sample photo suggests rice as a search term. The journal is still unchanged.",
   "alt": "FitSnap photo entry with a bowl of rice and a suggested food",
   "image": ""
  },
  {
   "id": "fitsnap--1",
   "archived": "0",
   "title": "Food",
   "caption": "Choose the entry that matches the preparation. Cooked rice and dry rice have different values for the same weight.",
   "alt": "Food library results for rice inside FitSnap",
   "image": ""
  },
  {
   "id": "fitsnap--2",
   "archived": "0",
   "title": "Portion",
   "caption": "Enter the measured amount, check the unit and confirm the selection. The nutrient preview updates before the meal is saved.",
   "alt": "The portion confirmation with measured amount and estimated nutrients",
   "image": ""
  },
  {
   "id": "fitsnap--3",
   "archived": "0",
   "title": "Saved meal",
   "caption": "Saving the meal adds its food items to the journal and updates the day’s totals.",
   "alt": "A saved meal listed in the FitSnap food journal",
   "image": ""
  },
  {
   "id": "fitsnap--4",
   "archived": "0",
   "title": "Client",
   "caption": "The client sees their own progress, nutrition and water intake in one place.",
   "alt": "FitSnap client overview with personal progress and daily nutrition",
   "image": ""
  },
  {
   "id": "fitsnap--5",
   "archived": "0",
   "title": "Coach",
   "caption": "The coach starts with a list of clients and can open an individual record to review meals and targets.",
   "alt": "Coach dashboard listing sample clients and their activity",
   "image": ""
  },
  {
   "id": "fitsnap--cover",
   "archived": "0",
   "title": "Food journal",
   "caption": "A client’s day in the food journal.",
   "alt": "FitSnap food journal with a calorie ring, nutrient bars and a daily meal log",
   "image": ""
  },
  {
   "id": "fitsnap--phone",
   "archived": "0",
   "title": "Mobile journal",
   "caption": "The same journal on a smaller screen.",
   "alt": "FitSnap daily nutrition summary on a phone",
   "image": ""
  },
  {
   "id": "halima-fitness-club--0",
   "archived": "0",
   "title": "Homepage",
   "caption": "Visitors can go straight to the consultation or explore programmes first.",
   "alt": "Coaching homepage with links to programmes and consultation",
   "image": ""
  },
  {
   "id": "halima-fitness-club--1",
   "archived": "0",
   "title": "Programmes",
   "caption": "Start with a goal or browse all ten programmes. Each option opens a dedicated page.",
   "alt": "Programme directory with ten online coaching options",
   "image": ""
  },
  {
   "id": "halima-fitness-club--cover",
   "archived": "0",
   "title": "Homepage",
   "caption": "The client homepage, captured from the delivered source.",
   "alt": "Halima Fitness Club homepage with the coach, online programmes and a consultation link",
   "image": ""
  },
  {
   "id": "sanskar-studio--0",
   "archived": "0",
   "title": "Service",
   "caption": "A service record supplies the page title, introductory copy and what’s included.",
   "alt": "Generated website design page with a list of included services",
   "image": ""
  },
  {
   "id": "sanskar-studio--1",
   "archived": "0",
   "title": "Industry",
   "caption": "The restaurant page links back to related services. The same generator builds the other three industry pages.",
   "alt": "Generated restaurant marketing page with relevant services",
   "image": ""
  },
  {
   "id": "sanskar-studio--2",
   "archived": "0",
   "title": "Enquiry",
   "caption": "The visitor can bring a service into the enquiry form, add a business goal and prepare an email draft.",
   "alt": "Project enquiry form on the contact page with a sample business brief",
   "image": ""
  },
  {
   "id": "sanskar-studio--cover",
   "archived": "0",
   "title": "Homepage",
   "caption": "The business homepage built from the shared layout.",
   "alt": "Sanskar Studio homepage with two reaching hands and a marketing services menu",
   "image": ""
  },
  {
   "id": "sanskar-studio--phone",
   "archived": "0",
   "title": "Mobile homepage",
   "caption": "The homepage reflows around the headline on mobile.",
   "alt": "Sanskar Studio mobile homepage with compact navigation",
   "image": ""
  }
 ]
}$content$::jsonb;
 visible jsonb;
begin
 lock table public.site_workspace in share row exclusive mode;
 select jsonb_object_agg(k, coalesce((
   select jsonb_agg(row order by pos)
   from jsonb_array_elements(slots->k) with ordinality as r(row,pos)
   where exists(select 1 from public.site_live l,
     jsonb_array_elements(l.content->'projects') p
     where p->>'id'=split_part(row->>'id','--',1))
 ),'[]'::jsonb)) into visible from unnest(array['slides','tours']) as keys(k);
 update public.site_workspace set draft=slots||draft,published=slots||published;
 update public.site_history set snapshot=slots||snapshot;
 update public.site_live set content=visible||content;
end $$;
commit;

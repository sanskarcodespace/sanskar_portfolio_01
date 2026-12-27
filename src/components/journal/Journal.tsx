'use client';
import {useSite} from '@/lib/cms/context'
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { type Article } from '@/lib/journal/articles';
import { Magazine, type Selection } from './Magazine';
import { Signoff } from './Cover';
import { bookmarks, snapshot, restoreShelf } from './library';
import { Reader } from './Reader';
import './journal.css';

function Rack({articles, select}:{articles:Article[];select:(value:Selection)=>void}){
  const track=useRef<HTMLDivElement>(null);
  const [active,setActive]=useState(0);
  function go(index:number){
    const t=track.current!;
    const item=t.children[index] as HTMLElement;
    if(!item)return;
    t.scrollTo({left:item.offsetLeft-(t.children[0] as HTMLElement).offsetLeft,behavior:document.documentElement.dataset.motion==='Reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  return <div className="journal-rack">
    <div ref={track} className="issue-track" onScroll={e=>{
      const t=e.currentTarget;
      const step=(t.children[1] as HTMLElement)?.offsetLeft-(t.children[0] as HTMLElement).offsetLeft;
      if(step>0)setActive(Math.max(0,Math.min(articles.length-1,Math.round(t.scrollLeft/step))));
    }}>
      {articles.map((article,i)=><Magazine key={article.id} article={article} select={select} index={i} />)}
    </div>
    {articles.length>1 && <div className="issue-pager" role="group" aria-label="Choose a magazine">
      <small>Swipe to explore</small>
      {articles.map((a,i)=><button key={a.id} aria-label={'Show '+a.title} aria-current={i===active?'true':undefined} onClick={()=>go(i)}><span/></button>)}
    </div>}
  </div>;
}

function Catalogue({articles,select,title,intro,categoryNames}:{categoryNames?:string[];title?:string;intro?:string;articles:Article[];select:(v:Selection)=>void}){
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState('All');
  const [saved,setSaved]=useState<string[]>([]);
  useLayoutEffect(()=>{
    const sync=()=>setSaved(bookmarks());
    sync();
    const shelf=restoreShelf();
    if(shelf){setFilter(shelf.filter); setQuery(shelf.query)}
    window.addEventListener('storage',sync);
    window.addEventListener('pageshow',sync);
    return ()=>{window.removeEventListener('storage',sync);window.removeEventListener('pageshow',sync)};
  },[]);
  const available=[...new Set([...(categoryNames||[]),...articles.map(a=>a.category)])];
  const terms=query.toLowerCase().trim().split(/\s+/);
  const matches=articles.filter(a=>{
    const text=[a.title,a.subtitle,a.category,a.description,...a.tags,...a.content].join(' ').toLowerCase();
    return (filter==='All'||filter===a.category||(filter==='Saved'&&saved.includes(a.slug)))&&terms.every(t=>text.includes(t));
  });
  const featured=[...articles].sort((a,b)=>Number(b.volume)-Number(a.volume)).find(a=>a.featured);
  return <>
    <a href="/#articles" className="journal-back">← &nbsp; Back to Home</a>
    <h1>{title||'My Digital Journal.'}</h1>
    <p className="catalogue-copy">{intro??'I write about the decisions behind my code, from the way a meal gets logged to what a small quantum experiment can tell us.'}</p>
    {featured && <section className="journal-feature" aria-labelledby="featured-title" data-theme-cover={featured.cover.theme}>
      <Magazine article={featured} featured select={select}/>
      <div>
        <p className="journal-label">Featured article &nbsp; / &nbsp; Vol. {featured.volume}</p>
        <h2 id="featured-title">{featured.title}</h2>
        <p>{featured.description}</p>
        <button className="pill secondary" data-open-id="featured-copy" aria-haspopup="dialog" onClick={e=>{
          e.currentTarget.focus({preventScroll:true});
          select({article:featured,opener:e.currentTarget});
        }}>Read preview ↗</button>
      </div>
    </section>}
    <section className="journal-tools" aria-labelledby="collection">
      <div><h2 id="collection">The collection</h2>
        <label className="journal-search">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
          <input type="search" placeholder="Search articles" aria-label="Search articles" value={query} onChange={e=>setQuery(e.target.value)}/>
        </label>
      </div>
      <div role="group" aria-label="Filter articles" className="journal-filters">
        {['All',...available,'Saved'].map(c=><button key={c} aria-pressed={c===filter} onClick={()=>setFilter(c)}>{c}</button>)}
      </div>
      {filter==='Saved' && <p className="saved-info">Bookmarks are stored in this browser on this device.</p>}
      <span role="status" className="sr-only">{matches.length} matching {matches.length===1?'article':'articles'}</span>
      {matches.length ? <Rack key={matches.map(a=>a.id).join()} articles={matches} select={select}/> :
        <div className="journal-empty"><h3>{query?'No matches this time.':filter==='Saved'?'No articles saved yet.':'No articles in this section yet.'}</h3>
          <button className="pill secondary" onClick={()=>{setQuery('');setFilter('All')}}>Show all articles</button>
        </div>}
    </section>
    <Signoff />
  </>;
}

export function Journal({articles,catalogue=false,title,intro,categoryNames}:{categoryNames?:string[];title?:string;intro?:string;articles:Article[];catalogue?:boolean}){
 const headings=useSite().headings[0]
  const surface=useRef<HTMLElement>(null);
  const [selection,setSelection]=useState<Selection|null>(null);
  const [closing,setClosing]=useState(false);

  useEffect(()=>{
    const root=surface.current!;
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue;
        entry.target.setAttribute('data-placed','');
        observer.unobserve(entry.target);
      }
    },{threshold:0.06});
    if(!catalogue)observer.observe(root);
    root.querySelectorAll('.journal-sign').forEach(el=>observer.observe(el));
    return ()=>observer.disconnect();
  },[catalogue]);

  useLayoutEffect(()=>{
    let frame=0;
    function recover(){
      const shelf=restoreShelf();
      if(!shelf || history.state?.journalSlug) return;
      setSelection(null);
      // The issue already on screen should not replay its initial drop
      // animation under the restored focus ring.
      surface.current?.setAttribute('data-returning','');
      surface.current?.setAttribute('data-placed','');
      // Wait for the catalogue filters and responsive carousel to lay out.
      frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{
        const opener=Array.from(surface.current?.querySelectorAll<HTMLButtonElement>('[data-open-id]')??[]).find(b=>b.dataset.openId===shelf.id);
        if(!opener) return;
        const track=opener.closest('.issue-track');
        if(track)track.scrollTo({left:opener.offsetLeft-(track.firstElementChild as HTMLElement).offsetLeft,behavior:'instant'});
        const r=opener.getBoundingClientRect();
        const top=shelf.top<innerHeight*.85 && shelf.top+r.height>innerHeight*.15 ? shelf.top : (innerHeight-r.height)/2;
        window.scrollTo({top:scrollY+r.top-top,behavior:'instant'});
        opener.focus({preventScroll:true});
        const state={...history.state};
        delete state.journalReturn;
        history.replaceState(state,'');
      })});
    }
    recover();
    const pageshow=(e:PageTransitionEvent)=>{if(e.persisted) recover()};
    window.addEventListener('pageshow',pageshow);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('pageshow',pageshow)};
  },[]);
  const returning = useRef(false);
  const readerUrl = useRef('');
  useEffect(()=>{
    let frame = 0;
    function restore(){
      cancelAnimationFrame(frame);
      const id=history.state?.journalOpener;
      const article=articles.find(a=>a.slug===history.state?.journalSlug);
      const opener=Array.from(surface.current?.querySelectorAll<HTMLButtonElement>('[data-open-id]')??[]).find(b=>b.dataset.openId===id);
      if(opener && article){
        returning.current = false;
        readerUrl.current = location.href;
        setClosing(false);
        setSelection({opener,article});
      } else {
        // Chrome can refocus the initial #articles fragment after popstate.
        // Keep the dialog modal through traversal, even without animation.
        // Back may also replay the pre-rotation scroll offset. At popstate
        // the page still has the live position of the resized cover. Keep it
        // only on same-URL dismissals, never on navigation to a related link.
        const local = location.href === readerUrl.current
          ? surface.current?.querySelector('.journal-reader[open]') : null;
        const top = window.scrollY;
        frame = requestAnimationFrame(() => {
          if (local?.isConnected && window.scrollY !== top) {
            window.scrollTo({ top, behavior: 'instant' });
          }
          if (local && history.state?.journalReturn) {
            const state={...history.state};
            delete state.journalReturn;
            history.replaceState(state,'');
          }
          setClosing(true);
        });
      }
    }
    if(history.state?.journalSlug)restore();
    window.addEventListener('popstate',restore);
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener('popstate',restore);
    };
  },[articles]);

  function select(s:Selection) {
    if(selection)return;
    returning.current = false;
    readerUrl.current = location.href;
    history.pushState({journalReturn:snapshot(s.opener),journalSlug:s.article.slug,journalOpener:s.opener.dataset.openId},'');
    setClosing(false);
    setSelection(s);
  }
  function close(){
    if (closing || returning.current) return;
    if (history.state?.journalSlug) {
      returning.current = true;
      history.back();
    } else {
      setClosing(true);
    }
  }
  return <section ref={surface} id={catalogue?'catalogue':'articles'} tabIndex={-1} data-nosnippet=""
    aria-label={catalogue?'Digital journal':'Articles and insights'}
    className={catalogue?'journal catalogue':'journal home-journal'}>
    <div className="frame">
      <noscript><nav className="plain-articles" aria-label="Read full articles">
        {articles.map(a=><a href={'/articles/'+a.slug} key={a.slug}>{a.title} ↗</a>)}
      </nav></noscript>
      {catalogue ? <Catalogue categoryNames={categoryNames} articles={articles} title={title} intro={intro} select={select}/> : <>
        <div className="journal-intro">
          <div>
            <p className="journal-label">04 &nbsp; / &nbsp; Articles</p>
            <h2><span>{headings.journal}</span></h2>
          </div>
          <p>{headings.summary}</p>
        </div>
        <Rack articles={articles.length>3?[...articles].sort((a,b)=>Number(b.featured)-Number(a.featured)||Number(b.volume)-Number(a.volume)).slice(0,3):articles} select={select} />
        <div className="journal-end">
          <Link className="pill primary" href="/articles" prefetch={false}>Explore all articles <span className="disc" aria-hidden="true">↗</span></Link>
          <Signoff />
        </div>
      </>}
    </div>
    {selection && <Reader key={selection.article.slug} selection={selection} close={close} closing={closing} finish={()=>setSelection(null)}/>}
  </section>;
}

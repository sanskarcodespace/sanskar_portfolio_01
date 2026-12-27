import { useLayoutEffect, useRef } from 'react';
import { showAnchoredDialog } from '../useReadingPosition';
import { Artwork, Cover } from './Cover';
import { openReading } from './library';
import type { Selection } from './Magazine';

type Props = { selection: Selection; closing: boolean; close:()=>void; finish:()=>void };
export function Reader({selection:{article,opener}, closing, close, finish}:Props) {
  const modal=useRef<HTMLDialogElement>(null);
  const control=useRef<((closing:boolean)=>void) | null>(null);
  const callbacks=useRef({finish,close});
  useLayoutEffect(()=>{callbacks.current={finish,close}});
  useLayoutEffect(()=>{
    const dialog=modal.current!;
    const source=opener.closest('.journal-feature')?.querySelector<HTMLElement>('.issue-button') ?? opener;
    const book=dialog.querySelector<HTMLElement>('.reader-book')!;
    const cover=dialog.querySelector<HTMLElement>('.reader-hinge')!;
    const veil=dialog.querySelector<HTMLElement>('.reader-veil')!;
    const text=dialog.querySelector<HTMLElement>('.reader-text')!;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const previous=history.scrollRestoration;
    history.scrollRestoration='manual';
    showAnchoredDialog(dialog,opener);
    dialog.querySelector<HTMLButtonElement>('.reader-close')!.focus({preventScroll:true});
    source.dataset.lifted='';
    let animations:Animation[]=[];
    let reverse=false, disposed=false, resize=0;
    const duration=document.documentElement.dataset.motion==='Gentle'?600:1100;
    function release(){
      if(disposed)return;
      disposed=true;
      cancelAnimationFrame(resize);
      animations.forEach(a=>a.cancel());
      delete source.dataset.lifted;
      history.scrollRestoration=previous;
      dialog.close();
      if(opener.isConnected)opener.focus({preventScroll:true});
    }
    function complete(){
      if(disposed || !reverse)return;
      release();
      callbacks.current.finish();
    }
    // Centre the closed book first. As the spine turns, slide the right leaf
    // half a page across on wide screens, making space for the inside cover.
    function prepare(time:number){
      animations.forEach(a=>a.cancel());
      animations=[];
      if(motion.matches||document.documentElement.dataset.motion==='Reduced'){complete();return}
      const origin=source.getBoundingClientRect();
      const rect=book.getBoundingClientRect();
      const dx=origin.x+origin.width/2-rect.x-rect.width/2;
      const dy=origin.y+origin.height/2-rect.y-rect.height/2;
      const scale=origin.width/rect.width;
      const angle=getComputedStyle(source).getPropertyValue('--rest')||'0deg';
      const bent='translate3d('+dx+'px,'+dy+'px,0) rotate('+angle+') scale('+scale+')';
      const ease='cubic-bezier(.22,.75,.24,1)';
      const schedule=(el:HTMLElement,frames:Keyframe[])=>el.animate(frames,{duration,fill:'both'});
      animations=[
        schedule(book,[
          {transform:bent,easing:ease},
          {transform:'translateX(var(--centre)) rotate(-1deg) scale(.97)',offset:.42,easing:'ease-in-out'},
          {transform:'none'}
        ]),
        schedule(cover,[
          {transform:'rotateY(0deg)'},
          {transform:'rotateY(-5deg)',offset:.34,easing:'cubic-bezier(.42,0,.23,1)'},
          {transform:'rotateY(-180deg)'}
        ]),
        schedule(veil,[{opacity:0},{opacity:1,offset:.42},{opacity:1}]),
        schedule(text,[{opacity:0},{opacity:0,offset:.41},{opacity:1,offset:.7},{opacity:1}]),
      ];
      for(const animation of animations){
        animation.currentTime=time;
        animation.playbackRate=reverse?-1:1;
        animation.play();
      }
      animations[0].onfinish=complete;
    }
    function refit(){
      cancelAnimationFrame(resize);
      resize=requestAnimationFrame(()=>prepare(Number(animations[0]?.currentTime??duration)));
    }
    control.current=(closing)=>{
      if(closing===reverse)return;
      reverse=closing;
      if(!animations.length){complete();return}
      for(const animation of animations){
        animation.playbackRate=closing?-1:1;
        animation.play();
      }
    };
    prepare(0);
    window.addEventListener('resize',refit);
    motion.addEventListener('change',refit);
    return ()=>{
      window.removeEventListener('resize',refit);
      motion.removeEventListener('change',refit);
      control.current=null;
      release();
    };
  },[opener]);
  useLayoutEffect(()=>{control.current?.(closing)},[closing]);

  return <dialog className="journal-reader" ref={modal} data-theme-cover={article.cover.theme}
    aria-labelledby="reader-title" onCancel={e=>{e.preventDefault();close()}}
    onClick={e=>{if(e.target===e.currentTarget) close()}}>
    <div className="reader-veil"/>
    <div className="reader-controls">
      <button type="button" aria-label="Switch theme" onClick={()=>document.querySelector<HTMLButtonElement>('.pull .handle')?.click()}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18" fill="currentColor"/></svg>
      </button>
      <button type="button" className="reader-close" onClick={close}>Close <span aria-hidden="true">×</span></button>
    </div>
    <div className="reader-book">
      <article className="reader-text" tabIndex={0} aria-label="Article excerpt">
        <div className="reader-meta">Vol. {article.volume} &nbsp; / &nbsp; {article.category}</div>
        <h2 id="reader-title">{article.title}</h2>
        <div className="reader-by">{article.author} &nbsp; · &nbsp; {article.readingMinutes} min read{article.status === 'draft' && <span> &nbsp; · &nbsp; Local draft</span>}</div>
        <div className="reader-mobile-art"><Artwork article={article}/></div>
        <p className="reader-intro">{article.description}</p>
        <a className="read-article" href={'/articles/'+article.slug} onClick={openReading}>Read Full Article <span aria-hidden="true">↗</span></a>
        {article.content.map(p=><p key={p}>{p}</p>)}
        <nav aria-label="Related work">
          {article.links.map(link=><a key={link.href} href={link.href} {...(link.href.startsWith('https:')?{target:'_blank',rel:'noreferrer'}:{})}>{link.label} ↗</a>)}
        </nav>
      </article>
      <div className="reader-hinge" aria-hidden="true">
        <Cover article={article}/>
        <div className="reader-inside">
          <span className="issue-top"><b>Vol. {article.volume}</b><span>{article.status==='draft'?'Local draft':'Journal'}</span></span>
          <Artwork article={article}/>
          <span>{article.subtitle}</span>
        </div>
      </div>
    </div>
  </dialog>;
}

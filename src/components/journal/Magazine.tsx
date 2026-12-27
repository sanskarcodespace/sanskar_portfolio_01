'use client';
import { useRef, type CSSProperties, type PointerEvent } from 'react';
import type { Article } from '@/lib/journal/articles';
import { Cover } from './Cover';

export type Selection = { article: Article; opener: HTMLButtonElement };
export function Magazine({article, select, index = 0, featured = false}:{
  article: Article; select?:(selection:Selection)=>void; index?:number; featured?:boolean;
}) {
  const touch = useRef<{x:number;y:number;dragged:boolean} | null>(null);
  const raf = useRef(0);
  function move(e:PointerEvent<HTMLButtonElement>) {
    if (e.pointerType !== 'mouse') {
      const start = touch.current;
      if(start && Math.hypot(e.clientX-start.x,e.clientY-start.y)>9) start.dragged=true;
      return;
    }
    if(document.documentElement.dataset.motion==='Reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const {clientX,clientY,currentTarget:button} = e;
    cancelAnimationFrame(raf.current);
    raf.current=requestAnimationFrame(()=>{
      const r=button.getBoundingClientRect();
      const x=(clientX-r.left)/r.width, y=(clientY-r.top)/r.height;
      button.style.setProperty('--yaw', (x-.5)*8+'deg');
      button.style.setProperty('--pitch', (.5-y)*8+'deg');
      button.style.setProperty('--shine', (x-.5)*95+'%');
    });
  }
  function reset(button:HTMLButtonElement) {
    cancelAnimationFrame(raf.current);
    for(const key of ['--yaw','--pitch','--shine']) button.style.removeProperty(key);
  }
  return <button type="button" className="issue-button" aria-haspopup={select?'dialog':undefined}
    aria-description={article.cover.alt} data-volume={article.volume} data-theme-cover={article.cover.theme}
    data-open-id={(featured?'feature-':'issue-')+article.slug}
    style={{'--order':index} as CSSProperties}
    onPointerDown={e=>{touch.current={x:e.clientX,y:e.clientY,dragged:false}}}
    onPointerMove={move} onPointerLeave={e=>reset(e.currentTarget)}
    onPointerCancel={()=>{touch.current=null}}
    onClick={e=>{
      if(e.detail && touch.current?.dragged) return;
      reset(e.currentTarget);
      e.currentTarget.focus({preventScroll:true});
      if(select)select({article,opener:e.currentTarget});
      else location.assign('/articles/'+article.slug);
    }}>
    <span className="issue-place">
      <span className="issue-stack">
        <Cover article={article} />
        <span className="issue-curl"/>
        <span className="issue-cta">{select?'Preview':'Read article'} ↗</span>
      </span>
    </span>
  </button>;
}

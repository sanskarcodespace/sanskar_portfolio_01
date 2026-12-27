import { useState, useRef, useEffect } from 'react';
import { Monitor, Tablet, Smartphone } from 'lucide-react';
import { Modal } from '../client';
import { groups, type Site } from '@/lib/cms/model';
export function Diff({ old, next }: { old: Site; next: Site }) {
  return (
    <div className="cms-diff">
      {Object.keys(groups).map((k) => {
        const changes = Array.from(new Set([...old[k], ...next[k]].map((r) => r.id))).flatMap((id) => {
          const a = old[k].find((r) => r.id === id),
            b = next[k].find((r) => r.id === id);
          const label = b?.title || b?.name || a?.title || a?.name || groups[k].title;
          const before = old[k].findIndex((r) => r.id === id),
            after = next[k].findIndex((r) => r.id === id);
          const rows = Object.keys({ ...a, ...b })
            .filter((f) => f !== 'id' && a?.[f] !== b?.[f] && (a?.[f] || b?.[f]))
            .map((f) => ({ field: groups[k].fields[f]?.label || f, a: a?.[f], b: b?.[f] }));
          if (before !== after && a && b)
            rows.push({ field: 'Position', a: String(before + 1), b: String(after + 1) });
          return rows.map(({ field, a, b }) => (
            <div key={id + field}>
              <strong>
                {label} · {field}
              </strong>
              <del>{a || '—'}</del>
              <ins>{b || '—'}</ins>
            </div>
          ));
        });
        return changes.length ? (
          <details key={k} open>
            <summary>
              {groups[k].title} · {changes.length}
            </summary>
            {changes}
          </details>
        ) : null;
      })}
    </div>
  );
}
function Page({ path, width, label }: { path: string; width: number; label: string }) {
  const box = useRef<HTMLDivElement>(null),
    [scale, set] = useState(1);
  useEffect(() => {
    const obs = new ResizeObserver(([e]) => set(Math.min(1, e.contentRect.width / width)));
    obs.observe(box.current!);
    return () => obs.disconnect();
  }, [width]);
  const h = Math.max(800, Math.round(540 / scale));
  return (
    <section>
      <strong>{label}</strong>
      <div className="cms-preview" ref={box} style={{ height: h * scale }}>
        <iframe
          title={label}
          src={path}
          style={{ width, height: h, transform: 'scale(' + scale + ')' }}
        />
      </div>
    </section>
  );
}
export function Preview({ site, close, slug }: { site: Site; close: () => void; slug: string }) {
  const [width, size] = useState(1440),
    [compare, toggle] = useState(false),
    [project, pick] = useState(slug);
  const path = project.startsWith('/')
    ? '/website-preview?view=' + project.slice(1)
    : '/website-preview?project=' + encodeURIComponent(project);
  return (
    <Modal close={close} wide title="Private website preview">
      <div className="cms-preview-ui">
        <div className="cms-actions">
          {(
            [
              ['Desktop', 1440, Monitor],
              ['Tablet', 768, Tablet],
              ['Mobile', 390, Smartphone],
            ] as const
          ).map(([label, w, Icon]) => (
            <button className="cms-btn" key={label} aria-pressed={w === width} onClick={() => size(w)}>
              <Icon size={16} />
              {label}
            </button>
          ))}
          <select aria-label="Page" value={project} onChange={(e) => pick(e.target.value)}>
            <option value="">Homepage</option>
            <option value="/about">About Me &amp; skills</option>
            <option value="/github">GitHub activity</option>
            <option value="/certificates">Certificates</option>
            {site.projects
              .filter((p) => p.visible === '1' && p.archived !== '1')
              .map((p) => (
                <option key={p.id} value={p.slug}>
                  {p.name}
                </option>
              ))}
          </select>
          <button className="cms-btn" aria-pressed={compare} onClick={() => toggle(!compare)}>
            Compare
          </button>
        </div>
        <div className="cms-frames">
          {compare && <Page path={path + '&live=1'} width={width} label="Published" />}
          <Page path={path} width={width} label="Private draft" />
        </div>
      </div>
    </Modal>
  );
}

import { useState, useEffect, useId } from 'react';
import { Upload, Link2 } from 'lucide-react';
import { groups, active, lines, assetTypes, type Site, type Row, type Stored } from '@/lib/cms/model';
import { imagePath, type Media } from '@/lib/portfolio-admin/types';
import { Modal } from '../client';

export type Target = { key: string; id: string; field: string; type: string };
export type Focus = { key: string; id: string };
const accepts: Record<string, string> = {
  pdf: 'application/pdf',
  image: 'image/png,image/webp,image/jpeg,image/avif',
  video: 'video/mp4,video/webm',
};
export const fileUrl = (id: string) => '/api/site-file/' + id;
export const size = (n: number) =>
  n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB';
export function UploadFile({
  site,
  journal,
  target,
  onUpload,
  close,
}: {
  site: Site;
  journal: Media[];
  target: Target;
  onUpload: (form: FormData) => Promise<void>;
  close: () => void;
}) {
  const [selected, set] = useState<File>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [url, view] = useState(''),
    [dim, measure] = useState([0, 0]);
  const [width, resize] = useState('2000'),
    [crop, adjust] = useState([0, 0, 100, 100]);
  useEffect(() => {
    if (!selected) return;
    const src = URL.createObjectURL(selected);
    view(src);
    return () => URL.revokeObjectURL(src);
  }, [selected]);
  const image = selected?.type.startsWith('image/'),
    [x, y, w, h] = crop;
  async function save() {
    if (!selected) return;
    const form = new FormData();
    form.set('file', selected);
    form.set('size', width);
    if (image && dim[0] && (x || y || w < 100 || h < 100))
      form.set(
        'crop',
        JSON.stringify({
          left: Math.floor((dim[0] * x) / 100),
          top: Math.floor((dim[1] * y) / 100),
          width: Math.floor((dim[0] * w) / 100),
          height: Math.floor((dim[1] * h) / 100),
        }),
      );
    wait(true);
    fail('');
    try {
      await onUpload(form);
    } catch (e) {
      fail((e as Error).message);
      wait(false);
    }
  }
  const sources = [
    ...site.media
      .filter((m) => active(m) && m.file.endsWith('.webp'))
      .map((m) => ({ path: fileUrl(m.file), label: 'Website · ' + m.name, name: m.name })),
    ...journal
      .filter((m) => !m.archived_at)
      .map((m) => ({ path: imagePath(m), label: 'Journal · ' + m.filename, name: m.filename })),
  ];
  async function reuse(path: string) {
    const entry = sources.find((s) => s.path === path);
    if (!entry) return;
    wait(true);
    fail('');
    set(undefined);
    try {
      const result = await fetch(entry.path, { mode: 'same-origin', cache: 'no-store' });
      const blob = await result.blob();
      if (!result.ok || !blob.type.startsWith('image/')) throw Error();
      set(new File([blob], entry.name, { type: blob.type }));
      adjust([0, 0, 100, 100]);
    } catch {
      fail('Could not load this image. Choose another source.');
    } finally {
      wait(false);
    }
  }
  const accept =
    target.type === 'document'
      ? accepts.image + ',' + accepts.pdf
      : target.type === 'gallery'
        ? accepts.image
        : accepts[target.type] || Object.values(accepts).join(',');
  return (
    <Modal
      title={
        target.field === 'file' && target.key === 'media' ? 'Replace asset' : 'Upload to private library'
      }
      close={close}
      busy={busy}
    >
      <div className="cms-upload">
        <p>
          Up to 8 MB locally. Images are saved as WebP with transparency. Uploading alone never makes a
          file public.
        </p>
        {accept.includes('image/') && sources.length > 0 && (
          <label>
            Crop a copy of an existing image
            <select value="" disabled={busy} onChange={(e) => reuse(e.target.value)}>
              <option value="">Choose from library</option>
              {sources.map((s) => (
                <option key={s.path} value={s.path}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <input
          type="file"
          disabled={busy}
          aria-label="Choose file"
          accept={accept}
          onChange={(e) => {
            set(e.target.files?.[0]);
            fail('');
            adjust([0, 0, 100, 100]);
          }}
        />
        {image && url && (
          <>
            <div className="cms-crop">
              <img
                src={url}
                alt="Crop source"
                onLoad={(e) => measure([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])}
              />
              <span style={{ left: x + '%', top: y + '%', width: w + '%', height: h + '%' }} />
            </div>
            <div className="cms-fields">
              {['Left', 'Top', 'Width', 'Height'].map((label, i) => (
                <label key={label}>
                  {label} · {crop[i]}%
                  <input
                    type="range"
                    min={i < 2 ? 0 : 5}
                    max={i < 2 ? 95 : 100 - crop[i - 2]}
                    value={crop[i]}
                    onChange={(e) => {
                      const v = [...crop];
                      v[i] = +e.target.value;
                      if (i < 2) v[i + 2] = Math.min(100 - v[i], v[i + 2]);
                      adjust(v);
                    }}
                  />
                </label>
              ))}
              <label>
                Maximum edge
                <select value={width} onChange={(e) => resize(e.target.value)}>
                  {[400, 800, 1200, 1600, 2000, 2400].map((n) => (
                    <option key={n} value={n}>
                      {n} px
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="cms-btn accent" disabled={busy || !selected} onClick={save}>
          {busy ? 'Checking file…' : 'Upload file'}
        </button>
      </div>
    </Modal>
  );
}

export function Fields({
  site,
  group,
  row,
  files,
  upload,
  patch,
}: {
  site: Site;
  group: string;
  row: Row;
  files: Stored[];
  upload: (v: Target) => void;
  patch: (key: string, v: string) => void;
}) {
  const uuid = useId();
  return (
    <div className="cms-fields">
      {Object.entries(groups[group].fields).map(([key, f]) => {
        const value = row[key],
          id = uuid + key,
          change = (v: string) => patch(key, v);
        const asset = assetTypes.includes(f.type),
          selected = lines(value);
        if (f.type === 'stored') return null;
        const range = ['scale', 'percent'].includes(f.type);
        const long = f.type === 'area' || f.type === 'lines';
        const available = site.media.filter(active).filter((m) => {
          const kind = files.find((x) => x.id === m.file)?.kind;
          return (
            kind === f.type ||
            (kind === 'image' && ['gallery', 'document'].includes(f.type)) ||
            (kind === 'pdf' && f.type === 'document')
          );
        });
        const multi = f.type === 'gallery';
        return (
          <div
            key={key}
            className={
              'cms-field ' + (long || multi ? 'span' : '') + (f.type === 'check' ? ' toggle' : '')
            }
          >
            <label htmlFor={id}>
              {f.label}
              {f.required && ' *'}
              {range && ' · ' + value + '%'}
            </label>
            {asset ? (
              <>
                <div className="cms-pick">
                  <select
                    id={id}
                    value={multi ? selected : value}
                    multiple={multi}
                    onChange={(e) =>
                      change(
                        multi
                          ? Array.from(e.target.selectedOptions)
                              .map((n) => n.value)
                              .join('\n')
                          : e.target.value,
                      )
                    }
                  >
                    {!multi && (
                      <option value="">
                        {group === 'resume' ? 'Approved original' : 'Default / none'}
                      </option>
                    )}
                    {available.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.folder ? m.folder + ' / ' : ''}
                        {m.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="cms-btn"
                    title={'Upload ' + f.label}
                    aria-label={'Upload ' + f.label}
                    onClick={() => upload({ key: group, id: row.id, field: key, type: f.type })}
                  >
                    <Upload size={16} />
                  </button>
                </div>
                {selected.map((id) => {
                  const m = site.media.find((a) => a.id === id);
                  return m ? (
                    <a
                      className="cms-file"
                      href={fileUrl(m.file)}
                      target="_blank"
                      rel="noreferrer"
                      key={id}
                    >
                      {m.file.endsWith('webp') ? (
                        <img
                          src={fileUrl(m.file) + '?w=240'}
                          alt={m.alt}
                          style={
                            key === 'photo'
                              ? {
                                  objectPosition: row.x + '% ' + row.y + '%',
                                  scale: Number(row.zoom) / 100,
                                  transformOrigin: row.x + '% ' + row.y + '%',
                                }
                              : undefined
                          }
                        />
                      ) : (
                        <>
                          <Link2 size={15} /> Preview {m.name}
                        </>
                      )}
                    </a>
                  ) : null;
                })}
              </>
            ) : f.type === 'check' ? (
              <input
                type="checkbox"
                id={id}
                checked={value === '1'}
                onChange={(e) => change(e.target.checked ? '1' : '0')}
              />
            ) : long ? (
              <textarea
                rows={f.type === 'lines' ? 3 : 4}
                id={id}
                maxLength={f.max}
                value={value}
                onChange={(e) => change(e.target.value)}
              />
            ) : f.type === 'repo' ? (
              <input id={id} value={value} readOnly />
            ) : f.options || f.type === 'project' || f.type === 'entry' ? (
              <select id={id} value={value} onChange={(e) => change(e.target.value)}>
                {f.options ? (
                  f.options.map((v) => <option key={v}>{v}</option>)
                ) : (
                  <>
                    <option value="">{f.type === 'entry' ? 'Independent chapter' : 'No project'}</option>
                    {(f.type === 'entry' ? site.story : site.projects).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name || p.title || 'Untitled'}
                        {!active(p) && ' (private)'}
                      </option>
                    ))}
                  </>
                )}
              </select>
            ) : (
              <input
                id={id}
                type={
                  range
                    ? 'range'
                    : f.type === 'date'
                      ? 'date'
                      : f.type === 'limit'
                        ? 'number'
                        : f.type === 'email'
                          ? 'email'
                          : 'text'
                }
                value={value}
                maxLength={f.max}
                min={f.type === 'scale' ? 100 : 0}
                max={f.type === 'scale' ? 260 : f.type === 'limit' ? 80 : 100}
                onChange={(e) => change(e.target.value)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

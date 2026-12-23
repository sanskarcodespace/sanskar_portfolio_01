import {RichEssay} from './Rich';
import { studies } from '@/lib/studies';
import type { Block, Manuscript } from '@/lib/journal/copy';

type Frame = Extract<Block, { kind: 'image' }>['image'];

function Diagram({ flow }: { flow: boolean }) {
  const labels = flow
    ? ['Enquiry', 'CRM record', 'Draft reply']
    : ['Image', 'Features', 'Six qubits'];
  return (
    <svg
      viewBox="0 0 720 385"
      role="img"
      aria-label={
        flow
          ? 'An enquiry becomes a CRM record and a draft. Someone reviews it and either resolves a question or approves the reply.'
          : 'Image details become numerical features encoded in a six-qubit circuit. Measurements inform classification.'
      }
      fontFamily="system-ui,sans-serif"
      textAnchor="middle"
      className="diagram"
    >
      <rect width="720" height="385" fill="currentColor" fillOpacity=".065" />
      <g fill="currentColor">
        <text x="34" y="44" fontSize="17" fontWeight="600" letterSpacing="2" textAnchor="start">
          {flow ? '01    /    PROPOSED WORKFLOW' : '01    /    CONCEPTUAL PIPELINE'}
        </text>
        {labels.map((label, i) => (
          <g key={label} transform={'translate(' + (135 + 225 * i) + ' 138)'}>
            <rect
              x="-87"
              y="-58"
              width="174"
              height="172"
              rx="12"
              fill="var(--story-paper)"
              stroke="currentColor"
              strokeOpacity=".3"
            />
            <text y="84" fontSize="22" fontWeight="550">
              {label}
            </text>
            {i !== 2 && (
              <path d="M88 26h46m-9-8 9 8-9 8" strokeWidth="2" fill="none" stroke="currentColor" />
            )}
          </g>
        ))}
      </g>
      <g
        strokeWidth="3"
        stroke="currentColor"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {flow ? (
          <>
            <path d="M106 119h58q11 0 11 11v28q0 11-11 11h-30l-20 15v-15h-8q-11 0-11-11v-28q0-11 11-11Zm11 19h37m-37 13h24" />
            <rect x="322" y="119" width="76" height="56" rx="7" />
            <circle cx="344" cy="140" r="8" />
            <path d="M332 161q12-19 24 0m11-24h18m-18 12h18m-18 12h12" />
            <path d="M593 118h-34v60h51v-26m-34 3 4-14 28-28 10 10-28 28zM573 166h26" />
            <path
              strokeWidth="2"
              d="M585 253v57H455m8-8-8 8 8 8m-195-8H142l8-8m-8 8 8 8M134 296v-34l-8 8m8-8 8 8"
            />
          </>
        ) : (
          <>
            {Array.from({ length: 36 }, (_, i) => (
              <rect
                key={i}
                stroke="none"
                fill="currentColor"
                opacity={0.12 + ((i * 17 + i * i) % 10) / 12}
                width="10"
                height="10"
                x={99 + (i % 6) * 12}
                y={111 + Math.floor(i / 6) * 12}
              />
            ))}
            {[44, 18, 68, 56, 24, 36, 50].map((h, i) => (
              <path strokeWidth="8" key={i} d={'M' + (322 + i * 13) + ' 179v-' + h} />
            ))}
            {Array.from({ length: 6 }, (_, i) => (
              <g key={i} transform={'translate(534 ' + (116 + i * 12) + ')'}>
                <path strokeWidth="2" d="M0 0h102" />
                <circle cx={18 + i * 13} r="4" fill="var(--story-paper)" />
              </g>
            ))}
            <path strokeWidth="2" d="M585 253v57H451m8-8-8 8 8 8M270 310h-64m8-8-8 8 8 8" />
          </>
        )}
      </g>
      <g fill="currentColor" fontSize="21" fontWeight="500">
        <text x="360" y="317">
          {flow ? 'Human review' : 'Measurement'}
        </text>
        <text x={flow ? 135 : 121} y={flow ? 349 : 317}>
          {flow ? 'Clarify details' : 'Classification'}
        </text>
        {flow && (
          <text x="360" y="350" fontSize="18">
            Approve or clarify
          </text>
        )}
      </g>
    </svg>
  );
}

function Plate({ frame, caption }: { frame: Frame; caption: string }) {
  const shot = [studies.fitsnap.cover, ...studies.fitsnap.steps].find((s) => s.file === frame);
  const path = '/studies/' + frame;
  return (
    <figure data-reveal="">
      <button className="plate" type="button" aria-haspopup="dialog">
        <span className="sr-only">Enlarge image · </span>
        {shot ? (
          <img
            src={path + '.webp'}
            loading="lazy"
            decoding="async"
            alt={shot.alt}
            width="2160"
            height="1350"
            srcSet={
              path + '-small.webp 800w, ' + path + '-medium.webp 1280w, ' + path + '.webp 2160w'
            }
            sizes="(max-width: 760px) 92vw, 710px"
          />
        ) : (
          <Diagram flow={frame === 'workflow'} />
        )}
        <span aria-hidden="true">＋</span>
      </button>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

export function TextBlock({ block: b }: { block: Block }) {
  if (typeof b === 'string') return <p>{b}</p>;
  if (b.kind==='link' && !/^(?:https:\/\/|\/(?![\/\\]))/i.test(b.href)) return null;
  switch (b.kind) {
    case 'link':
      return (
        <p>
          <a
            href={b.href}
            {...(b.href.startsWith('https:') ? { target: '_blank', rel: 'noreferrer' } : {})}
          >
            {b.label} ↗
          </a>
        </p>
      );
    case 'image':
      return <Plate frame={b.image} caption={b.caption} />;
    case 'compare':
      return (
        <div className="comparison">
          {b.frames.map((frame, i) => (
            <Plate key={frame} frame={frame} caption={b.labels[i]} />
          ))}
        </div>
      );
    case 'subhead':
      return <h3>{b.text}</h3>;
    case 'quote':
      return <blockquote data-reveal="">{b.text}</blockquote>;
    case 'takeaway':
    case 'note':
      return (
        <aside className="observation">
          <strong>{b.kind === 'note' ? 'A closer look' : 'Key takeaway'}</strong>
          {b.text}
        </aside>
      );
    case 'list':
    case 'steps': {
      const List = b.kind === 'list' ? 'ul' : 'ol';
      return (
        <List>
          {b.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </List>
      );
    }
    case 'code':
      return (
        <pre tabIndex={0} aria-label="TypeScript example">
          <code>{b.text}</code>
        </pre>
      );
    case 'table':
      return (
        <div className="table-scroll" role="region" aria-label={b.caption} tabIndex={0}>
          <table>
            <caption>{b.caption}</caption>
            <thead>
              <tr>
                {b.columns.map((col) => (
                  <th scope="col" key={col}>
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, i) =>
                    i ? (
                      <td key={i}>{cell}</td>
                    ) : (
                      <th scope="row" key={i}>
                        {cell}
                      </th>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

export function Essay({ copy, description }: { copy: Manuscript; description: string }) {
  if(copy.rich)return <RichEssay copy={copy} description={description}/>;
  return (
    <div className="essay" id="essay" tabIndex={-1}>
      <section id="introduction" tabIndex={-1} aria-label="Introduction">
        <p className="standfirst">{description}</p>
        <p>{copy.opening}</p>
      </section>
      {copy.chapters.map((c) => (
        <section key={c.id} id={c.id} aria-labelledby={'heading-' + c.id} tabIndex={-1}>
          <h2 id={'heading-' + c.id} data-reveal="">
            {c.heading}
          </h2>
          {c.blocks.map((block, i) => (
            <TextBlock key={i} block={block} />
          ))}
        </section>
      ))}
    </div>
  );
}

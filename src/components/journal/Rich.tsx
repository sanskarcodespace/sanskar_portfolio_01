import { responsiveImage } from '@/lib/journal/images';
import { Fragment, type ReactNode } from 'react';
import type { JSONContent } from '@tiptap/core';
import type { RootContent } from 'hast';
import type { Manuscript } from '@/lib/journal/copy';
import { syntax } from '@/lib/journal/highlight';
import { plain, validUrl } from '@/lib/journal/document';
import { TextBlock } from './Manuscript';

function highlighted(n: RootContent, i: number): ReactNode {
  if (n.type === 'text') return n.value;
  if (n.type === 'element')
    return (
      <span
        key={i}
        className={Array.isArray(n.properties.className) ? n.properties.className.join(' ') : undefined}
      >
        {n.children.map(highlighted)}
      </span>
    );
}
function code(n: JSONContent) {
  const value = plain(n),
    lang = n.attrs?.language;
  if (value.length > 32000) return value;
  const tree =
    lang && syntax.registered(lang)
      ? syntax.highlight(lang, value)
      : syntax.highlightAuto(value, { subset: ['javascript', 'python', 'css', 'sql', 'bash', 'xml'] });
  return tree.children.map(highlighted);
}
function RichNode({ node: n, media }: { node: JSONContent; media: Manuscript['media'] }) {
  const a = n.attrs || {},
    children = n.content?.map((v, i) => <RichNode key={i} node={v} media={media} />);
  switch (n.type) {
    case 'text':
      return (n.marks || []).reduce<ReactNode>((s, m) => {
        switch (m.type) {
          case 'bold':
            return <strong>{s}</strong>;
          case 'italic':
            return <em>{s}</em>;
          case 'underline':
            return <u>{s}</u>;
          case 'strike':
            return <s>{s}</s>;
          case 'code':
            return <code>{s}</code>;
          case 'link':
            return validUrl(m.attrs?.href) ? (
              <a href={m.attrs!.href} target="_blank" rel="noopener noreferrer">
                {s}
              </a>
            ) : (
              s
            );
          default:
            return s;
        }
      }, n.text);
    case 'horizontalRule':
      return <hr />;
    case 'hardBreak':
      return <br />;
    case 'paragraph':
      return <p>{children}</p>;
    case 'heading':
      return a.level === 4 ? (
        <h4>{children}</h4>
      ) : a.level === 3 ? (
        <h3>{children}</h3>
      ) : (
        <h2>{children}</h2>
      );
    case 'bulletList':
      return <ul>{children}</ul>;
    case 'orderedList':
      return <ol start={a.start}>{children}</ol>;
    case 'listItem':
      return <li>{children}</li>;
    case 'blockquote':
      return <blockquote data-reveal="">{children}</blockquote>;
    case 'callout':
      return (
        <aside className="observation">
          <strong>{a.styleName === 'takeaway' ? 'Key takeaway' : 'A closer look'}</strong>
          {children}
        </aside>
      );
    case 'codeBlock':
      return (
        <pre tabIndex={0}>
          <code>{code(n)}</code>
        </pre>
      );
    case 'table':
      return (
        <div className="table-scroll" role="region" aria-label="Article table" tabIndex={0}>
          <table>
            <tbody>{children}</tbody>
          </table>
        </div>
      );
    case 'tableRow':
      return <tr>{children}</tr>;
    case 'tableCell':
      return (
        <td colSpan={a.colspan} rowSpan={a.rowspan}>
          {children}
        </td>
      );
    case 'tableHeader':
      return (
        <th colSpan={a.colspan} rowSpan={a.rowspan} scope="col">
          {children}
        </th>
      );
    case 'picture': {
      const src = media ? media[a.id]?.url : '/api/admin/media/' + a.id;
      return src ? (
        <figure data-reveal="">
          <button type="button" className="plate" aria-haspopup="dialog">
            <span className="sr-only">Enlarge image · </span>
            <img
              src={src}
              {...responsiveImage(src, '(max-width: 800px) 94vw, 760px')}
              decoding="async"
              alt={a.alt}
              loading="lazy"
            />
            <span aria-hidden="true">＋</span>
          </button>
          {a.caption && <figcaption>{a.caption}</figcaption>}
        </figure>
      ) : null;
    }
    case 'plate':
      return <TextBlock block={a.block} />;
    default:
      return null;
  }
}
export function RichEssay({ copy, description }: { copy: Manuscript; description: string }) {
  const sections: JSONContent[][] = [[]];
  for (const n of copy.rich?.content || []) {
    if (n.type === 'heading' && n.attrs?.level === 2) sections.push([]);
    sections[sections.length - 1].push(n);
  }
  return (
    <div className="essay rich-essay" id="essay" tabIndex={-1}>
      {sections.map((nodes, i) => (
        <section
          key={i}
          tabIndex={-1}
          id={i ? copy.chapters[i - 1].id : 'introduction'}
          aria-label={i ? copy.chapters[i - 1].heading : 'Introduction'}
        >
          {!i && description && <p className="standfirst">{description}</p>}
          {nodes.map((n, j) => (
            <Fragment key={j}>
              <RichNode node={n} media={copy.media} />
            </Fragment>
          ))}
        </section>
      ))}
    </div>
  );
}

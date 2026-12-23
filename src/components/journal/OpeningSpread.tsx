import type { Article } from '@/lib/journal/articles';
import { Cover } from './Cover';
export function Portrait({ photo }: { photo?: string }) {
  return (
    <span className="by-photo">
      <img
        src={photo ? '/api/admin/media/' + photo : '/hero-suit-400.webp'}
        width="400"
        height="600"
        alt=""
      />
    </span>
  );
}

export function OpeningSpread({ article: a, photo }: { article: Article; photo?: string }) {
  const draft = a.status === 'draft';
  return (
    <header className="opening-spread">
      <div className="issue-heading">
        <p className="print-label">
          Vol. {a.volume} <i /> {a.category}
        </p>
        <h1 id="publication-title" tabIndex={-1}>
          {a.title.slice(0, -a.cover.emphasis.length)}
          <em>{a.cover.emphasis}</em>
        </h1>
        <p className="deck">{a.subtitle}</p>
        <div className="byline">
          <Portrait photo={photo} />
          <div>
            <strong>{a.author}</strong>
            <p>
              {a.readingMinutes} min read
              {draft ? ' · Local draft' : a.publishedAt && ' · ' + a.publishedAt.slice(0, 10)}
            </p>
          </div>
        </div>
      </div>
      <div className="reading-cover issue-button" role="img" aria-label={a.cover.alt}>
        <span className="issue-place">
          <span className="issue-stack">
            <Cover article={a} eager />
          </span>
        </span>
      </div>
    </header>
  );
}

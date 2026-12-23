import { localJournal } from '@/lib/journal/source';
export default async function MissingArticle() {
  return (
    <main className="frame missing">
      <p className="eyebrow">Sanskar Sharma &nbsp; / &nbsp; 404</p>
      <h1>Article unavailable.</h1>
      <p>This issue may still be a draft. Check the address or explore my work.</p>
      <div>
        {(await localJournal()) && (
          <a className="pill primary" href="/articles">
            Back to Journal
          </a>
        )}
        <a href="/" className="pill secondary">
          Back home
        </a>
      </div>
    </main>
  );
}

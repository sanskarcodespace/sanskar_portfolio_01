import { website } from '@/lib/cms/server';
import { Folio, Unavailable } from '@/components/profile/Folio';
import { pageMetadata } from '@/lib/metadata';
import { readFeed } from '@/lib/github/feed';
import { Activity } from '@/components/github/Activity';
export const generateMetadata = () => pageMetadata(undefined, 'github');
export default async function Developer() {
  const site = await website(),
    page = site.gitPage[0];
  if (!page) return <Unavailable title="GitHub activity" />;
  const feed = await readFeed(site);
  return (
    <Folio section="github">
      <Activity title={page.title} login={page.username} feed={feed} />
    </Folio>
  );
}

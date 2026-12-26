// Create inactive, uncredentialed imports for a future private n8n instance.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [, , origin, output] = process.argv;
if (!output || !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/.test(origin) || new URL(origin).origin !== origin)
  throw Error('Provide an HTTPS admin origin and a new private output directory.');
mkdirSync(output, { mode: 0o700 });
for (const name of ['portfolio-clock', 'portfolio-draft']) {
  const flow = JSON.parse(readFileSync(new URL('../workflows/' + name + '.json', import.meta.url)));
  delete flow.id;
  flow.active = false;
  for (const node of flow.nodes) {
    delete node.credentials;
    if (node.type !== 'n8n-nodes-base.httpRequest') continue;
    const suffix = node.parameters.url.match(
      /\/api\/admin\/automation(?:\?step=(?:research|outline|compose|save))?$/,
    );
    if (!suffix) throw Error('Review this callback before exporting.');
    node.parameters.url = origin + suffix[0];
    node.parameters.options = {
      ...node.parameters.options,
      redirect: { redirect: { followRedirects: false } },
    };
  }
  const body = JSON.stringify(flow, null, 2);
  if (/127\.0\.0\.1|localhost|http:\/\//i.test(body))
    throw Error('Loopback or insecure address in workflow.');
  writeFileSync(join(output, name + '.json'), body + '\n', { mode: 0o600, flag: 'wx' });
}

import { build } from 'esbuild';
import { resolve } from 'node:path';
const output = process.argv[2];
if (!output) throw Error('Provide the private Supabase deployment workspace');
const entry = 'supabase/functions/portfolio-editorial/index.ts';
const result = await build({
  entryPoints: [entry],
  outfile: resolve(output, entry),
  bundle: true,
  platform: 'neutral',
  format: 'esm',
  mainFields: ['module', 'main'],
  target: 'es2022',
  external: ['node:crypto'],
  metafile: true,
  plugins: [
    {
      name: 'exclude-next-runtime',
      setup(b) {
        b.onResolve({ filter: /^(server-only|sharp)$/ }, ({ path }) => ({
          path,
          external: true,
          sideEffects: false,
        }));
      },
    },
  ],
});
for (const file of Object.values(result.metafile.outputs)) {
  if (file.imports.some((i) => i.path !== 'node:crypto')) throw Error('Unexpected runtime import');
  console.log('Editorial worker', file.bytes, 'bytes');
}

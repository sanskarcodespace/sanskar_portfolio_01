import 'server-only';
import { createHash } from 'node:crypto';
// Keep hidden names and their editorial notes out of the public CMS snapshot.
export const repoKey = (fullName: string) =>
  createHash('sha256').update(fullName.toLowerCase()).digest('hex');

import 'server-only';
import type { Article } from './articles';

type Frame = 'photo' | 'food' | 'portion' | 'saved' | 'coach' | 'journal' | 'workflow' | 'experiment';
export type Block =
  | string
  | { kind: 'subhead' | 'quote' | 'note' | 'takeaway' | 'code'; text: string }
  | { kind: 'steps' | 'list'; items: string[] }
  | { kind: 'image'; image: Frame; caption: string }
  | { kind: 'compare'; frames: [Frame, Frame]; labels: [string, string] }
  | { kind: 'table'; caption: string; columns: string[]; rows: string[][] }
  | { kind: 'link'; label: string; href: string };

export type Chapter = { id: string; heading: string; blocks: Block[] };
export type Manuscript = {
  media?: Record<string,{url:string;alt:string}>;
  rich?: import('@tiptap/core').JSONContent;
  opening: string;
  chapters: Chapter[];
  invitation: string;
  prompts: string[];
};

export function readingTime(article: Pick<Article, 'id' | 'description'>, copy: Manuscript) {
  const { opening, chapters } = copy;
  const text = [article.description, opening];
  for (const { heading, blocks } of chapters) {
    text.push(heading);
    for (const block of blocks) {
      if (typeof block === 'string') text.push(block);
      else if ('text' in block) text.push(block.text);
      else if ('items' in block) text.push(...block.items);
      else if (block.kind === 'table')
        text.push(block.caption, ...block.columns, ...block.rows.flat());
      else if (block.kind === 'image') text.push(block.caption);
      else if (block.kind === 'compare') text.push(...block.labels);
      else text.push(block.label);
    }
  }
  const words = text.join(' ').match(/[\p{L}\p{N}]+(?:[’.'–-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
  return { words, minutes: Math.max(1, Math.ceil(words / 200)) };
}

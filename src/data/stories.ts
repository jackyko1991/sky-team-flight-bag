import { Story } from '../content/schema';

const files = import.meta.glob('/content/stories/*.json', { eager: true, import: 'default' });

/** Real aviation events behind scenarios, by id. */
export const STORIES = new Map<string, Story>(Object.values(files).map((raw) => {
  const s = Story.parse(raw);
  return [s.id, s];
}));
export const storyById = (id: string | undefined): Story | undefined => (id ? STORIES.get(id) : undefined);

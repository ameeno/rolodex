// Tag colors context: one fetch of /api/tags/meta shared across the app.
import { createContext, useContext, type ReactNode } from 'react';
import { useTags } from './api';

const TagColorsContext = createContext<Record<string, string>>({});
const TagCountsContext = createContext<Record<string, number>>({});

export function useTagColors() {
  return useContext(TagColorsContext);
}
export function useTagCounts() {
  return useContext(TagCountsContext);
}

export function TagColorsProvider({ children }: { children: ReactNode }) {
  const { data } = useTags();
  return (
    <TagColorsContext.Provider value={data?.colors ?? {}}>
      <TagCountsContext.Provider value={data?.counts ?? {}}>{children}</TagCountsContext.Provider>
    </TagColorsContext.Provider>
  );
}

/** Colors offered when assigning a tag color. */
export const TAG_PALETTE = [
  '#209dd7',
  '#753991',
  '#ecad0a',
  '#3f8f5f',
  '#c0563f',
  '#4a6fa5',
  '#b0722f',
  '#6b5b95',
];

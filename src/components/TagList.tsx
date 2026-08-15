import { useTagColors } from '../tags';

export default function TagList({ tags }: { tags: string[] }) {
  const colors = useTagColors();
  if (!tags || tags.length === 0) return null;
  return (
    <div className="tag-list">
      {tags.map((t) => {
        const color = colors[t];
        return (
          <span key={t} className={'tag' + (color ? ' tag-colored' : '')} style={color ? { backgroundColor: color } : undefined}>
            {t}
          </span>
        );
      })}
    </div>
  );
}

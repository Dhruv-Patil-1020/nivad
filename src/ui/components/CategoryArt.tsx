import { categoryById } from '../../domain/categories';
import type { CategoryId } from '../../domain/types';
import { iconFor } from '../icons';
import { resolvePublicPath } from '../publicUrl';
import { FallbackImage } from './FallbackImage';

const artFile: Partial<Record<CategoryId, string>> = {
  needs: 'category/use.jpg',
  body: 'category/body.jpg',
  person: 'category/person.jpg',
};

/** Household pictures for home cards. Hidden until photos are turned on. */
export function CategoryArt({ id, showPhoto = false }: { id: CategoryId; showPhoto?: boolean }) {
  const file = showPhoto ? artFile[id] : undefined;
  const Icon = iconFor(categoryById(id).icon);
  const icon = <Icon aria-hidden="true" absoluteStrokeWidth size={72} strokeWidth={1.75} className="text-ink" />;
  if (!file) return icon;
  return <FallbackImage src={resolvePublicPath(file)} alt="" fallback={icon} />;
}

import type { CategoryId } from '../../domain/types';
import { resolvePublicPath } from '../publicUrl';

/** Household pictures for the four home cards. No faces. */
export function CategoryArt({ id }: { id: CategoryId }) {
  return (
    <img src={resolvePublicPath(`category/${id}.jpg`)} alt="" />
  );
}

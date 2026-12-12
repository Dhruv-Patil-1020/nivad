import { categoryById } from '../../domain/categories';
import { mr, type MarathiKey } from '../../domain/strings.mr';
import type { CategoryId } from '../../domain/types';
import { iconFor } from '../icons';
import { resolvePublicPath } from '../publicUrl';
import { FallbackImage } from './FallbackImage';

const categories: Partial<Record<CategoryId, string>> = {
  person: 'cat-family', activities: 'cat-activities', body: 'cat-feelings',
  today: 'cat-household', needs: 'cat-needs', say: 'cat-today',
};

const items: Partial<Record<MarathiKey, string>> = {
  'seed.person.talk-grandson': 'item-grandson',
  'seed.person.grandson': 'item-grandson',
  'seed.person.son': 'item-son',
  'seed.use.stick': 'item-stick',
  'seed.use.specs': 'item-glasses',
  'seed.body.sleep': 'item-sleep',
  'seed.use.radio': 'radio',
  'seed.food.water': 'cat-needs',
  'seed.home.talk-son': 'item-son',
  'seed.home.talk-daughter': 'item-daughter',
  'seed.home.sit-with-me': 'item-sit-with-me',
  'seed.home.handkerchief': 'item-handkerchief',
  'seed.home.shawl': 'item-shawl',
  'seed.home.fan': 'item-fan',
  'seed.home.light': 'item-light',
  'seed.home.heater': 'item-heater',
  'seed.home.tv-quiet': 'item-tv-quiet',
  'seed.home.veranda': 'item-veranda',
  'seed.home.newspaper': 'item-newspaper',
  'seed.home.evening-snack': 'item-evening-snack',
  'seed.home.medicine': 'item-medicine',
  'seed.home.uneasy': 'item-uneasy',
  'seed.home.headache': 'item-uneasy',
};

export function itemArt(label: string) {
  const key = (Object.keys(items) as MarathiKey[]).find((key) => mr[key] === label);
  return key ? items[key] : undefined;
}

export function illustrationUrl(file: string) {
  return resolvePublicPath(file === 'radio' ? 'images/radio.svg' : `illustrations/${file}.webp`);
}

export function Illustration({ file }: { file: string }) {
  return (
    <span className="art-halo" aria-hidden="true">
      <FallbackImage src={illustrationUrl(file)} alt="" fallback={null} />
    </span>
  );
}

export function CategoryArt({ id }: { id: CategoryId }) {
  const file = categories[id];
  if (file) return <Illustration file={file} />;
  const Icon = iconFor(categoryById(id).icon);
  return <Icon aria-hidden="true" size={48} />;
}

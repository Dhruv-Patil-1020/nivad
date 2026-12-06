import type { PhotoSize } from './types';

export function photosShown(settings: { photosEnabled: boolean; photoSize: PhotoSize }): boolean {
  return settings.photosEnabled === true && settings.photoSize !== 'off';
}

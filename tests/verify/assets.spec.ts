import { test, expect } from '@playwright/test';
import { imagesIn, scanImages } from './lib/images.ts';
import { targets } from './lib/targets.ts';

test('no image in source or any build carries EXIF or XMP metadata', async () => {
  const images = imagesIn(['public', 'src', ...Object.values(targets).map((t) => t.dir)]);
  expect(await scanImages(images)).toEqual([]);
});

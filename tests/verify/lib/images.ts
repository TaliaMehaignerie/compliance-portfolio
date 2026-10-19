import { walk } from './files.ts';

export const imageExtensions = /\.(png|jpe?g|webp|avif|gif|tiff?|heic)$/i;

export type ImageMetadata = { exif?: Uint8Array; xmp?: Uint8Array };

// EXIF can carry GPS and device details; XMP can carry author and edit history. Neither belongs.
export function metadataFailures(file: string, meta: ImageMetadata): string[] {
  const failures: string[] = [];
  if (meta.exif?.length) failures.push(`${file}: image carries EXIF metadata (may include GPS); strip it`);
  if (meta.xmp?.length) failures.push(`${file}: image carries XMP metadata; strip it`);
  return failures;
}

export async function scanImages(files: string[]): Promise<string[]> {
  const { default: sharp } = await import('sharp');
  const failures: string[] = [];
  for (const file of files) {
    try {
      failures.push(...metadataFailures(file, await sharp(file).metadata()));
    } catch (e) {
      failures.push(`${file}: could not read image metadata (${e instanceof Error ? e.message : String(e)})`);
    }
  }
  return failures;
}

export function imagesIn(dirs: string[]): string[] {
  return dirs.flatMap((dir) => walk(dir, (f) => imageExtensions.test(f)));
}

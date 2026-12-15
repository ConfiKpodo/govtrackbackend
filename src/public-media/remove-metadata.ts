import sharp, { type Sharp } from 'sharp';
import { stripVideoMetadata } from './video-metadata.js';

// Re-encoding writes only the picture: sharp drops EXIF, XMP and IPTC unless
// asked to keep them
const IMAGES: Record<string, (image: Sharp) => Sharp> = {
  'image/jpeg': (image) => image.jpeg({ quality: 90 }),
  'image/png': (image) => image.png(),
  'image/webp': (image) => image.webp({ quality: 90 }),
  'image/gif': (image) => image.gif(),
  'image/avif': (image) => image.avif({ quality: 60 }),
};

const VIDEOS = ['video/mp4', 'video/quicktime'];

// Photo and video formats whose metadata can be removed. Others (HEIC, WebM)
// are not published
export function canRemoveMetadata(mimeType: string) {
  return mimeType in IMAGES || VIDEOS.includes(mimeType);
}

export async function removeMetadata(file: Buffer, mimeType: string) {
  if (VIDEOS.includes(mimeType)) {
    return stripVideoMetadata(file);
  }

  const encode = IMAGES[mimeType];

  if (!encode) {
    throw new Error(`Cannot remove metadata from ${mimeType}`);
  }

  const image = sharp(file, { animated: true });
  const { pages = 1 } = await image.metadata();

  // The orientation tag is about to be lost, so the pixels are turned first
  if (pages === 1) {
    image.autoOrient();
  }

  // The colour profile describes the picture, not who took it or where
  return encode(image.keepIccProfile()).toBuffer();
}

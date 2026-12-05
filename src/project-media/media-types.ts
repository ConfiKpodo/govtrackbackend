// The files that may be uploaded, and where each kind is kept under the uploads
// folder. Types are decided from a file's bytes, not from what the client claims
const MB = 1024 * 1024;

export const MEDIA_KINDS = {
  IMAGE: { folder: 'images', maxBytes: 10 * MB },
  VIDEO: { folder: 'videos', maxBytes: 200 * MB },
  DOCUMENT: { folder: 'documents', maxBytes: 20 * MB },
} as const;

export type FileType = keyof typeof MEDIA_KINDS;

export const MAX_UPLOAD_BYTES = Math.max(
  ...Object.values(MEDIA_KINDS).map((kind) => kind.maxBytes),
);

const DOCX =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const CONTENT_TYPES: Record<
  string,
  { fileType: FileType; extension: string }
> = {
  'image/jpeg': { fileType: 'IMAGE', extension: '.jpg' },
  'image/png': { fileType: 'IMAGE', extension: '.png' },
  'image/gif': { fileType: 'IMAGE', extension: '.gif' },
  'image/webp': { fileType: 'IMAGE', extension: '.webp' },
  'image/avif': { fileType: 'IMAGE', extension: '.avif' },
  'image/heic': { fileType: 'IMAGE', extension: '.heic' },
  'video/mp4': { fileType: 'VIDEO', extension: '.mp4' },
  'video/quicktime': { fileType: 'VIDEO', extension: '.mov' },
  'video/webm': { fileType: 'VIDEO', extension: '.webm' },
  'application/pdf': { fileType: 'DOCUMENT', extension: '.pdf' },
  [DOCX]: { fileType: 'DOCUMENT', extension: '.docx' },
  [XLSX]: { fileType: 'DOCUMENT', extension: '.xlsx' },
};

const MP4_BRANDS = [
  'isom',
  'iso2',
  'iso4',
  'iso5',
  'iso6',
  'mp41',
  'mp42',
  'avc1',
  'dash',
  'M4V ',
  'MSNV',
];

// Covers what @nestjs/storage does not detect itself (it knows images and PDF)
export function detectOtherType(bytes: Buffer, originalName: string) {
  // MP4 and QuickTime: a box size, then "ftyp" and the major brand
  if (bytes.toString('latin1', 4, 8) === 'ftyp') {
    const brand = bytes.toString('latin1', 8, 12);

    if (brand === 'qt  ') {
      return 'video/quicktime';
    }

    return MP4_BRANDS.includes(brand) ? 'video/mp4' : undefined;
  }

  // WebM: an EBML header naming the "webm" document type
  if (bytes.readUInt32BE(0) === 0x1a45dfa3) {
    return bytes.includes('webm') ? 'video/webm' : undefined;
  }

  // Word and Excel files are ZIP archives, so the extension tells them apart
  if (bytes.readUInt32BE(0) === 0x504b0304) {
    const name = originalName.toLowerCase();

    if (name.endsWith('.docx')) {
      return DOCX;
    }

    return name.endsWith('.xlsx') ? XLSX : undefined;
  }

  return undefined;
}

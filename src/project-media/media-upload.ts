import { randomUUID } from 'node:crypto';
import { FileInterceptor } from '@nestjs/platform-express';
import { uploadToDisk } from '@nestjs/storage';
import {
  CONTENT_TYPES,
  detectOtherType,
  MAX_UPLOAD_BYTES,
  MEDIA_KINDS,
} from './media-types.js';

// Streams the "file" field to the uploads folder. Disallowed types are refused
// before anything is written
export const MediaUploadInterceptor = FileInterceptor('file', {
  storage: uploadToDisk({
    contentTypes: Object.keys(CONTENT_TYPES),
    detectContentType: (bytes, file) =>
      bytes.length >= 12
        ? detectOtherType(bytes, file.originalname)
        : undefined,
    // Built only from server-side values, never from the client's file name
    key: (file, request) => {
      const { fileType, extension } = CONTENT_TYPES[file.contentType!];
      const { folder } = MEDIA_KINDS[fileType];

      return `${folder}/${request.params.projectId}/${randomUUID()}${extension}`;
    },
  }),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  defParamCharset: 'utf8',
});

import { Injectable } from '@nestjs/common';
import { StorageDisk } from '@nestjs/storage';
import { removeMetadata } from './remove-metadata.js';

export const publicCopyKey = (storageKey: string) => `public/${storageKey}`;

// The public is never sent an uploaded photo or video, only a copy with its
// metadata removed. The original stays untouched as evidence
@Injectable()
export class PublicCopyService {
  constructor(private disk: StorageDisk) {}

  // Returns the key of the cleaned copy, making it first if needed
  async ensure(storageKey: string, mimeType: string) {
    const key = publicCopyKey(storageKey);

    if (!(await this.disk.exists(key))) {
      const original = await this.disk.getBuffer(storageKey);

      await this.disk.put(key, await removeMetadata(original, mimeType), {
        contentType: mimeType,
      });
    }

    return key;
  }
}

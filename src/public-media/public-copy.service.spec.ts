import { InMemoryDisk } from '@nestjs/storage';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { PublicCopyService } from './public-copy.service.js';
import { stripVideoMetadata } from './video-metadata.js';

const box = (type: string, ...contents: Buffer[]) => {
  const body = Buffer.concat(contents);
  const header = Buffer.alloc(8);
  header.writeUInt32BE(body.length + 8);
  header.write(type, 4, 'latin1');
  return Buffer.concat([header, body]);
};
const text = (value: string) => Buffer.from(value, 'latin1');

describe('public copies', () => {
  it('removes EXIF and GPS from a photo and keeps it upright', async () => {
    const disk = new InMemoryDisk();
    const original = await sharp({
      create: { width: 40, height: 20, channels: 3, background: '#336699' },
    })
      .withExif({
        IFD0: { Model: 'SecretPhone' },
        IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '5/1 36/1 0/1' },
      })
      // Stored sideways: viewers are told to turn it
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    expect((await sharp(original).metadata()).exif).toBeDefined();
    await disk.put('images/p/a.jpg', original);

    const key = await new PublicCopyService(disk).ensure(
      'images/p/a.jpg',
      'image/jpeg',
    );
    const copy = await disk.getBuffer(key);
    const metadata = await sharp(copy).metadata();

    expect(key).toBe('public/images/p/a.jpg');
    expect(metadata.exif).toBeUndefined();
    expect(metadata.xmp).toBeUndefined();
    expect(copy.includes('SecretPhone')).toBe(false);
    expect([metadata.width, metadata.height]).toEqual([20, 40]);
    // The original is evidence and is left alone
    expect(await disk.getBuffer('images/p/a.jpg')).toEqual(original);
  });

  it('blanks location boxes without moving any other byte', () => {
    const media = box('mdat', text('FRAMES'));
    const video = Buffer.concat([
      box('ftyp', text('isom0000')),
      box(
        'moov',
        box('mvhd', text('header')),
        box('udta', text('+05.6037-000.1870/')),
        box('trak', box('meta', text('SecretPhone'))),
      ),
      box('uuid', text('xmp-author')),
      media,
    ]);

    const copy = stripVideoMetadata(video);

    expect(copy).toHaveLength(video.length);
    for (const secret of ['+05.6037', 'SecretPhone', 'xmp-author']) {
      expect(copy.includes(secret)).toBe(false);
    }
    expect(copy.includes('header')).toBe(true);
    expect(copy.subarray(-media.length)).toEqual(media);
    expect(video.includes('SecretPhone')).toBe(true);
  });

  it.each([
    ['a box longer than the file', text('\0\0\x01\0moovabc')],
    ['no movie box', box('ftyp', text('isom'))],
    ['trailing data', Buffer.concat([box('moov'), text('+05.6')])],
  ])('refuses a video with %s', (_, video) => {
    expect(() => stripVideoMetadata(video)).toThrow();
  });
});

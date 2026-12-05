import { describe, expect, it } from 'vitest';
import { detectOtherType } from './media-types.js';

const mp4 = (brand: string) =>
  Buffer.from(`\0\0\0\x20ftyp${brand}\0\0\0\0`, 'latin1');
const webm = Buffer.from('\x1a\x45\xdf\xa3\x9f\x42\x82\x84webm', 'latin1');
const zip = Buffer.from('PK\x03\x04\x14\0\0\0\0\0\0\0', 'latin1');

describe('detectOtherType', () => {
  it.each([
    [mp4('isom'), 'a.mp4', 'video/mp4'],
    [mp4('qt  '), 'a.mov', 'video/quicktime'],
    [webm, 'a.webm', 'video/webm'],
    [zip, 'Report.DOCX', expect.stringContaining('wordprocessingml')],
    [zip, 'costs.xlsx', expect.stringContaining('spreadsheetml')],
    [zip, 'archive.zip', undefined],
    [mp4('zzzz'), 'a.mp4', undefined],
    [Buffer.from('<html><body></body>'), 'a.docx', undefined],
  ])('classifies case %#', (bytes, name, type) => {
    expect(detectOtherType(bytes, name)).toEqual(type);
  });
});

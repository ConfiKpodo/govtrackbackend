// MP4 and QuickTime files are a tree of boxes: a size, a four-letter type, then
// the contents. Location, device and author details live in these boxes
const PRIVATE = ['udta', 'meta', 'uuid'];
const CONTAINERS = ['moov', 'trak', 'mdia', 'moof', 'traf'];

// Blanks those boxes where they are. Renaming them to "free" instead of cutting
// them out keeps every other byte where the video's index expects it.
// Throws if the file cannot be read in full, so that nothing is half cleaned
export function stripVideoMetadata(file: Buffer) {
  const copy = Buffer.from(file);
  let foundMovie = false;

  const walk = (start: number, end: number) => {
    let offset = start;

    while (offset + 8 <= end) {
      let size = copy.readUInt32BE(offset);
      let header = 8;
      const type = copy.toString('latin1', offset + 4, offset + 8);

      if (size === 1 && offset + 16 <= end) {
        size = Number(copy.readBigUInt64BE(offset + 8));
        header = 16;
      } else if (size === 0) {
        size = end - offset;
      }

      if (size < header || offset + size > end) {
        throw new Error('Unreadable video structure');
      }

      foundMovie ||= type === 'moov';

      if (PRIVATE.includes(type)) {
        copy.write('free', offset + 4, 'latin1');
        copy.fill(0, offset + header, offset + size);
      } else if (CONTAINERS.includes(type)) {
        walk(offset + header, offset + size);
      }

      offset += size;
    }

    if (copy.subarray(offset, end).some((byte) => byte !== 0)) {
      throw new Error('Unreadable video structure');
    }
  };

  walk(0, copy.length);

  if (!foundMovie) {
    throw new Error('Not an MP4 or QuickTime video');
  }

  return copy;
}

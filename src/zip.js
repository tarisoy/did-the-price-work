// Just enough of the ZIP format to open an export.
const name = new TextDecoder();
const MAX = 0xffffffff, long = (view, at) => Number(view.getBigUint64(at, true));

/** The files of a zip: [{name, size, text()}]. Only the files that are asked for are unpacked. */
export async function unzip(blob) {
  const tail = new DataView(await blob.slice(-65577).arrayBuffer());
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip");
  let size = tail.getUint32(end + 12, true), start = tail.getUint32(end + 16, true);
  if (start === MAX) { // over 4 GB: the numbers are in a longer record, which is found through the 20 bytes before this one
    const at = long(tail, end - 12), more = new DataView(await blob.slice(at, at + 56).arrayBuffer());
    [size, start] = [long(more, 40), long(more, 48)];
  }
  const list = new DataView(await blob.slice(start, start + size).arrayBuffer());
  const files = [];
  for (let at = 0; at + 46 <= list.byteLength;) {
    const [method, length, extra, comment] = [10, 28, 30, 32].map((n) => list.getUint16(at + n, true));
    const next = at + 46 + length + extra + comment;
    let [full, packed, offset] = [24, 20, 42].map((n) => list.getUint32(at + n, true));
    for (let x = at + 46 + length; x + 4 <= next - comment; x += 4 + list.getUint16(x + 2, true)) {
      if (list.getUint16(x, true) !== 1) continue; // the field with the numbers that did not fit, in this order
      let n = x + 4;
      if (full === MAX) n += 8;
      if (packed === MAX) { packed = long(list, n); n += 8; }
      if (offset === MAX) offset = long(list, n);
      break;
    }
    files.push({
      size: full,
      name: name.decode(new Uint8Array(list.buffer, at + 46, length)),
      async text() {
        const head = new DataView(await blob.slice(offset, offset + 30).arrayBuffer());
        const from = offset + 30 + head.getUint16(26, true) + head.getUint16(28, true);
        const data = blob.slice(from, from + packed);
        return new Response(method ? data.stream().pipeThrough(new DecompressionStream("deflate-raw")) : data).text();
      },
    });
    at = next;
  }
  return files;
}

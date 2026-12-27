// Marks a JPEG as drawn for a sharper screen, so a browser shows it at its intended size.
// Plain Markdown images can't say how wide they are; without this a 2x picture shows twice as big.
// Browsers read it from the EXIF data, if the resolution and the size agree. Chrome skips it in a PNG.

/** The same JPEG, shown `scale` times smaller than its pixels, at width x height. */
export function withDensity(jpeg: Uint8Array, scale: number, width: number, height: number): Uint8Array {
  const [SHORT, LONG, RATIO] = [3, 4, 5];

  // EXIF: a header, one list of tags with the resolution, one with the size, then the resolution itself.
  const exif = new DataView(new ArrayBuffer(8 + 54 + 30 + 8));
  const [sizeAt, dpiAt] = [8 + 54, 8 + 54 + 30];
  let at = 0;
  const u16 = (v: number) => (exif.setUint16(at, v), (at += 2));
  const u32 = (v: number) => (exif.setUint32(at, v), (at += 4));
  const tag = (id: number, type: number, value: number) => {
    u16(id);
    u16(type);
    u32(1);
    if (type === SHORT) (u16(value), u16(0));
    else u32(value);
  };
  u32(0x4d4d002a);
  u32(8);
  u16(4);
  tag(0x011a, RATIO, dpiAt);
  tag(0x011b, RATIO, dpiAt);
  tag(0x0128, SHORT, 2); // per inch
  tag(0x8769, LONG, sizeAt);
  u32(0);
  u16(2);
  tag(0xa002, LONG, width);
  tag(0xa003, LONG, height);
  u32(0);
  u32(Math.round(72 * scale * 1000));
  u32(1000);

  const mark = new Uint8Array(10 + exif.byteLength);
  new DataView(mark.buffer).setUint16(2, 8 + exif.byteLength);
  mark.set([0xff, 0xe1]);
  mark.set([0x45, 0x78, 0x69, 0x66, 0, 0], 4); // "Exif"
  mark.set(new Uint8Array(exif.buffer), 10);

  // right after the two bytes every JPEG starts with
  const out = new Uint8Array(jpeg.length + mark.length);
  out.set(jpeg.subarray(0, 2));
  out.set(mark, 2);
  out.set(jpeg.subarray(2), 2 + mark.length);
  return out;
}

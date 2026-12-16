/**
 * m296 (3 Dec): read a boarding-pass barcode (PDF417 / Aztec / QR / Data Matrix) or a TDAC QR from a photo or screenshot,
 * in the browser, for free. The phone's own BarcodeDetector first (Android Chrome: no download); otherwise zxing-wasm's
 * reader (about 0.9 MB), loaded only when a member actually picks a picture. Nothing leaves the phone here.
 */
type Found = { text: string; format: string };
const FORMATS = ['pdf417', 'aztec', 'qr_code', 'data_matrix'];

async function viaDetector(img: ImageBitmap): Promise<Found[] | null> {
  const BD = (globalThis as unknown as { BarcodeDetector?: { new (o: { formats: string[] }): { detect: (s: ImageBitmap) => Promise<{ rawValue: string; format: string }[]> }; getSupportedFormats?: () => Promise<string[]> } }).BarcodeDetector;
  if (!BD) return null;
  try {
    const have = BD.getSupportedFormats ? await BD.getSupportedFormats() : FORMATS;
    const want = FORMATS.filter((f) => have.includes(f));
    if (!want.length) return null;
    const r = await new BD({ formats: want }).detect(img);
    return r.map((x) => ({ text: x.rawValue, format: x.format }));
  } catch { return null; }
}

async function viaZxing(file: Blob): Promise<Found[]> {
  const [{ readBarcodes, prepareZXingModule }, wasm] = await Promise.all([
    import('zxing-wasm/reader'),
    import('zxing-wasm/reader/zxing_reader.wasm?url'),
  ]);
  prepareZXingModule({ overrides: { locateFile: (p: string, prefix: string) => (p.endsWith('.wasm') ? (wasm as { default: string }).default : prefix + p) }, fireImmediately: true });
  const r = await readBarcodes(file, { formats: ['PDF417', 'Aztec', 'QRCode', 'DataMatrix'], tryHarder: true, tryRotate: true, tryInvert: true, maxNumberOfSymbols: 4 });
  return r.filter((x) => x.isValid && x.text).map((x) => ({ text: x.text, format: String(x.format) }));
}

/** Every barcode text found in the picture (empty when none). Never throws. */
export async function readBarcodeTexts(file: Blob): Promise<string[]> {
  let found: Found[] | null = null;
  try {
    if (typeof createImageBitmap === 'function') { const bmp = await createImageBitmap(file); found = await viaDetector(bmp); bmp.close?.(); }
  } catch { found = null; }
  if (!found || !found.length) { try { found = await viaZxing(file); } catch { found = []; } }
  return Array.from(new Set(found.map((f) => f.text)));
}

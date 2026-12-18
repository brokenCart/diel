import {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  HybridBinarizer,
  MultiFormatReader,
  RGBLuminanceSource,
} from "@zxing/library";

const SUPPORTED_FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"] as const;
const MAX_DECODE_WIDTH = 640;

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue?: string }[]>;
}

interface BarcodeDetectorConstructor {
  new (opts?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
}

interface WindowWithBarcodeDetector {
  BarcodeDetector?: BarcodeDetectorConstructor;
}

export type FrameBarcodeDecoder = (
  video: HTMLVideoElement
) => Promise<string | null>;

export function isCameraScanningSupported(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}

export function createZxingReader(): MultiFormatReader {
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
  ]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  const reader = new MultiFormatReader();
  reader.setHints(hints);
  return reader;
}

export function decodeBarcodeFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  reader?: MultiFormatReader
): string | null {
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) {
    return null;
  }

  const pixelCount = width * height;
  const luminances = new Uint8ClampedArray(pixelCount);
  for (let i = 0; i < pixelCount; i += 1) {
    const offset = i * 4;
    const r = rgba[offset];
    const g = rgba[offset + 1];
    const b = rgba[offset + 2];
    luminances[i] = (r + g * 2 + b) >> 2;
  }

  const source = new RGBLuminanceSource(luminances, width, height);
  const bitmap = new BinaryBitmap(new HybridBinarizer(source));
  const activeReader = reader ?? createZxingReader();

  try {
    const result = activeReader.decode(bitmap);
    return result.getText().trim() || null;
  } catch {
    return null;
  } finally {
    activeReader.reset();
  }
}

async function tryCreateNativeDecoder(): Promise<FrameBarcodeDecoder | null> {
  if (typeof window === "undefined") return null;
  const Detector = (window as unknown as WindowWithBarcodeDetector).BarcodeDetector;
  if (!Detector) return null;

  let formats: string[] = [...SUPPORTED_FORMATS];
  if (typeof Detector.getSupportedFormats === "function") {
    try {
      const supported = await Detector.getSupportedFormats();
      formats = SUPPORTED_FORMATS.filter((format) => supported.includes(format));
      if (formats.length === 0) return null;
    } catch {
      return null;
    }
  }

  try {
    const detector = new Detector({ formats });
    return async (video) => {
      try {
        const codes = await detector.detect(video);
        return codes[0]?.rawValue?.trim() || null;
      } catch {
        return null;
      }
    };
  } catch {
    return null;
  }
}

export async function createFrameBarcodeDecoder(): Promise<FrameBarcodeDecoder> {
  const nativeDecoder = await tryCreateNativeDecoder();
  if (nativeDecoder) return nativeDecoder;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const zxing = await import("@zxing/library");

  const hints = new Map();
  hints.set(zxing.DecodeHintType.POSSIBLE_FORMATS, [
    zxing.BarcodeFormat.EAN_13,
    zxing.BarcodeFormat.EAN_8,
    zxing.BarcodeFormat.UPC_A,
    zxing.BarcodeFormat.UPC_E,
  ]);
  hints.set(zxing.DecodeHintType.TRY_HARDER, true);
  const reader = new zxing.MultiFormatReader();
  reader.setHints(hints);

  return async (video) => {
    if (!ctx || video.videoWidth <= 0 || video.videoHeight <= 0) return null;
    const scale = Math.min(1, MAX_DECODE_WIDTH / video.videoWidth);
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.drawImage(video, 0, 0, width, height);
    const frame = ctx.getImageData(0, 0, width, height);
    return decodeBarcodeFromRgba(frame.data, width, height, reader);
  };
}

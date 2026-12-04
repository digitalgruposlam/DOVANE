import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

type ExifLike = Record<string, unknown> | null | undefined;

function rotationFromExif(exif: ExifLike): number {
  const raw = exif?.Orientation ?? exif?.orientation;
  const value = typeof raw === "number" ? raw : Number(raw);
  if (value === 3) return 180;
  if (value === 6) return 90;
  if (value === 8) return -90;
  return 0;
}

/**
 * Reescribe la foto aplicando EXIF y corrigiendo el caso típico de cámara:
 * el picker reporta vertical (width < height) pero los píxeles/base64 salen horizontales.
 */
export async function normalizeCapturedImage(input: {
  uri: string;
  width?: number;
  height?: number;
  exif?: ExifLike;
}): Promise<{ uri: string; base64?: string; width: number; height: number; mimeType: string }> {
  const context = ImageManipulator.manipulate(input.uri);
  const degrees = rotationFromExif(input.exif);
  if (degrees !== 0) context.rotate(degrees);

  const sourceW = input.width ?? 0;
  const sourceH = input.height ?? 0;
  if (Math.max(sourceW, sourceH) > 1600) {
    if (sourceW >= sourceH) context.resize({ width: 1600 });
    else context.resize({ height: 1600 });
  }

  const rendered = await context.renderAsync();
  let saved = await rendered.saveAsync({
    compress: 0.72,
    format: SaveFormat.JPEG,
    base64: true,
  });
  context.release?.();
  rendered.release?.();

  const expectedPortrait = sourceW > 0 && sourceH > 0 && sourceW < sourceH;
  const savedLandscape = saved.width > saved.height;
  if (expectedPortrait && savedLandscape) {
    const fix = ImageManipulator.manipulate(saved.uri);
    fix.rotate(90);
    const fixed = await fix.renderAsync();
    saved = await fixed.saveAsync({
      compress: 0.72,
      format: SaveFormat.JPEG,
      base64: true,
    });
    fix.release?.();
    fixed.release?.();
  }

  return {
    uri: saved.uri,
    base64: saved.base64,
    width: saved.width,
    height: saved.height,
    mimeType: "image/jpeg",
  };
}

import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

export type NormBox = { x: number; y: number; w: number; h: number };

/** Recorta con padding. box en fracciones 0–1. */
export async function cropNormalizedRegion(input: {
  uri: string;
  width: number;
  height: number;
  box: NormBox;
  pad?: number;
}): Promise<{ uri: string; base64?: string; width: number; height: number; mimeType: string }> {
  const pad = input.pad ?? 0.06;
  const x = Math.max(0, input.box.x - pad);
  const y = Math.max(0, input.box.y - pad);
  const right = Math.min(1, input.box.x + input.box.w + pad);
  const bottom = Math.min(1, input.box.y + input.box.h + pad);
  const originX = Math.round(x * input.width);
  const originY = Math.round(y * input.height);
  const width = Math.max(8, Math.round((right - x) * input.width));
  const height = Math.max(8, Math.round((bottom - y) * input.height));

  const context = ImageManipulator.manipulate(input.uri);
  context.crop({
    originX: Math.min(originX, Math.max(0, input.width - 8)),
    originY: Math.min(originY, Math.max(0, input.height - 8)),
    width: Math.min(width, input.width - originX),
    height: Math.min(height, input.height - originY),
  });
  if (Math.max(width, height) > 1600) {
    if (width >= height) context.resize({ width: 1600 });
    else context.resize({ height: 1600 });
  }

  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({
    compress: 0.78,
    format: SaveFormat.JPEG,
    base64: true,
  });
  context.release?.();
  rendered.release?.();

  return {
    uri: saved.uri,
    base64: saved.base64,
    width: saved.width,
    height: saved.height,
    mimeType: "image/jpeg",
  };
}

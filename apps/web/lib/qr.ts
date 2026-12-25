import jsQR, { type QRCode } from 'jsqr';

export type QrDecodeResult = {
  data: string;
  topLeftCorner: { x: number; y: number };
  topRightCorner: { x: number; y: number };
  bottomRightCorner: { x: number; y: number };
  bottomLeftCorner: { x: number; y: number };
} | null;

/**
 * Decode a QR code from raw canvas pixel data. 100% client-side via jsqr.
 */
export function decodeQR(
  data: Uint8ClampedArray,
  width: number,
  height: number
): QrDecodeResult {
  const result: QRCode | null = jsQR(data, width, height);
  if (!result) return null;
  const { topLeftCorner, topRightCorner, bottomRightCorner, bottomLeftCorner } =
    result.location;
  return {
    data: result.data,
    topLeftCorner,
    topRightCorner,
    bottomRightCorner,
    bottomLeftCorner,
  };
}

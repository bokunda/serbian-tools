/** PNG (Node.js Buffer) of the QR code for `text`. `scale` = pixels per module, 1–40 (default 8). */
export function qrPng(text: string, options?: { scale?: number }): Buffer;

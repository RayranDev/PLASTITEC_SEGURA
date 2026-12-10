// Image uploads: the type is decided by the file's own bytes, never by its name or headers.
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { HttpError } from '../http/errors.js';

const startsWith = (buffer, bytes, offset = 0) => bytes.every((byte, i) => buffer[offset + i] === byte);
const ascii = (text) => [...Buffer.from(text, 'ascii')];

export function detectImageType(buffer) {
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return 'jpg';
  if (startsWith(buffer, ascii('GIF87a')) || startsWith(buffer, ascii('GIF89a'))) return 'gif';
  if (startsWith(buffer, ascii('RIFF')) && startsWith(buffer, ascii('WEBP'), 8)) return 'webp';
  return null;
}

export async function saveUpload(uploadsDir, buffer) {
  const type = detectImageType(buffer);
  if (!type) throw new HttpError(415, 'unsupported_type', 'Solo se admiten imágenes PNG, JPG, WebP o GIF.');
  const name = `${randomBytes(16).toString('hex')}.${type}`;
  await mkdir(uploadsDir, { recursive: true });
  await writeFile(path.join(uploadsDir, name), buffer, { flag: 'wx' });
  return `uploads/${name}`;
}

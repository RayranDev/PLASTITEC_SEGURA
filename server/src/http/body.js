import { HttpError } from './errors.js';

export function readBody(req, limit) {
  const tooLarge = () => new HttpError(413, 'too_large', 'El archivo o la solicitud supera el tamaño permitido.');
  return new Promise((resolve, reject) => {
    if (Number(req.headers['content-length']) > limit) {
      req.resume();
      reject(tooLarge());
      return;
    }
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      if (size > limit) return;
      size += chunk.length;
      if (size > limit) {
        chunks.length = 0;
        reject(tooLarge());
      } else chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
    req.on('aborted', () => reject(new HttpError(400, 'aborted', 'La solicitud se interrumpió.')));
  });
}

export async function readJson(req, limit = 4096) {
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) {
    throw new HttpError(415, 'unsupported_type', 'La solicitud debe enviarse como JSON.');
  }
  const body = await readBody(req, limit);
  let data;
  try {
    data = JSON.parse(body.toString('utf8'));
  } catch {
    throw new HttpError(400, 'invalid_json', 'La solicitud no es un JSON válido.');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new HttpError(400, 'invalid_json', 'La solicitud no tiene el formato esperado.');
  }
  return data;
}

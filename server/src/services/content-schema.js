// Validates the content document. Returns a clean copy with only known fields, in a stable order.
import { HttpError } from '../http/errors.js';

function fail(where, problem) {
  throw new HttpError(400, 'invalid_content', `El contenido no es válido (${where}: ${problem}).`);
}

const string = (max) => (v, where) => {
  if (typeof v !== 'string') fail(where, 'debe ser texto');
  if (v.length > max) fail(where, `supera ${max} caracteres`);
  return v;
};
const matching = (regex, problem) => (v, where) => (typeof v === 'string' && regex.test(v) ? v : fail(where, problem));
const boolean = (v, where) => (typeof v === 'boolean' ? v : fail(where, 'debe ser verdadero o falso'));
const integer = (min = 0, max = Number.MAX_SAFE_INTEGER) => (v, where) =>
  (Number.isInteger(v) && v >= min && v <= max ? v : fail(where, 'número fuera de rango'));
const oneOf = (values) => (v, where) => (values.includes(v) ? v : fail(where, 'valor no permitido'));
const optional = (check) => (v, where) => (v === undefined ? undefined : check(v, where));
const nullable = (check) => (v, where) => (v === undefined || v === null ? null : check(v, where));
const list = (check, max) => (v, where) => {
  if (!Array.isArray(v)) fail(where, 'debe ser una lista');
  if (v.length > max) fail(where, `tiene más de ${max} elementos`);
  return v.map((item, i) => check(item, `${where}[${i}]`));
};
const object = (shape) => (v, where) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) fail(where, 'debe ser un objeto');
  const out = {};
  for (const [key, check] of Object.entries(shape)) {
    const value = check(v[key], `${where}.${key}`);
    if (value !== undefined) out[key] = value;
  }
  return out;
};
const uniqueById = (check) => (v, where) => {
  const items = check(v, where);
  if (new Set(items.map((item) => item.id)).size !== items.length) fail(where, 'hay identificadores repetidos');
  return items;
};

export function isHttpUrl(value) {
  if (!/^https?:\/\/[^\s]+$/i.test(value)) return false;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

const optionalHttpUrl = (v, where) => {
  const text = string(600)(v, where);
  return text === '' || isHttpUrl(text) ? text : fail(where, 'el enlace debe empezar por http:// o https://');
};
const email = matching(/^$|^[^\s@<>"]+@[^\s@<>"]+\.[A-Za-z]{2,}$/, 'correo no válido');
const isoDate = matching(/^\d{4}-\d{2}-\d{2}$/, 'fecha no válida');
const reference = matching(/^[\w-]{0,60}$/, 'referencia no válida');
const keyword = matching(/^[a-z-]{1,30}$/, 'valor no permitido');

// "Title | Area | Link" per line; only the link column is rendered as a hyperlink.
const documentList = (v, where) => {
  const text = string(10_000)(v, where);
  for (const line of text.split('\n')) {
    const link = (line.split('|')[2] ?? '').trim();
    if (link && !isHttpUrl(link)) fail(where, 'hay un enlace que no empieza por http:// o https://');
  }
  return text;
};

const article = object({
  id: integer(), title: string(200), cat: string(60), featured: optional(boolean), pub: boolean,
  date: isoDate, updated: optional(isoDate), summary: string(600), body: string(20_000),
  img: optional(reference), rec: optional(string(2000)), sev: optional(oneOf(['', 'info', 'media', 'alta'])),
  by: optional(string(120)), tags: optional(string(200)), source: optional(string(200)), url: optional(optionalHttpUrl),
});

const answer = (v, where) => {
  if (!Array.isArray(v) || v.length !== 2) fail(where, 'cada respuesta lleva texto y explicación');
  return v.map((text, i) => string(1000)(text, `${where}[${i}]`));
};

const question = object({
  id: integer(), kind: oneOf(['taller', 'prueba']), title: string(200), scene: string(1000), prompt: string(300),
  options: list(answer, 6), right: integer(-1, 5),
});

const learningRoute = object({
  id: integer(), k: string(120), intro: string(500), why: string(1500),
  lesson: list(string(500), 30), impacts: list(string(500), 30), commits: list(string(500), 30),
  guide: nullable(integer()), img: optional(reference), pub: boolean, qs: uniqueById(list(question, 60)),
});

const area = object({
  id: integer(), k: string(120), what: string(600), risk: string(600), habit: string(600),
  guide: nullable(integer()), img: optional(reference), pub: boolean,
});

const image = object({
  id: matching(/^[\w-]{1,60}$/, 'identificador no válido'),
  file: matching(/^(?:uploads\/[a-f0-9]{32}\.(?:png|jpg|webp|gif)|[A-Za-z0-9][\w.-]{0,80}\.(?:png|jpe?g|webp|gif))$/, 'archivo no válido'),
  label: string(120),
  group: oneOf(['pose', 'season', 'icon']),
});

const SHAPE = {
  news: uniqueById(list(article, 2000)),
  routes: uniqueById(list(learningRoute, 100)),
  areas: uniqueById(list(area, 100)),
  poli: object({ bubble: boolean, greeting: string(120), tips: list(string(300), 200) }),
  report: object({ email, url: optionalHttpUrl }),
  sgsi: object({
    daruma: optionalHttpUrl,
    docs: documentList,
    sections: list(object({ id: integer(), k: string(200), hint: string(1000), body: string(10_000), pub: boolean }), 60),
  }),
  images: uniqueById(list(image, 500)),
  campaign: keyword,
  campaignPrev: nullable(keyword),
  season: keyword,
  seasonV: integer(),
  palette: keyword,
  nextId: integer(),
  inboxSkip: list(string(60), 500),
  contentV: integer(),
};

export function validateContent(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('contenido', 'debe ser un objeto');
  const unknown = Object.keys(input).find((key) => !Object.hasOwn(SHAPE, key));
  if (unknown) fail(unknown.slice(0, 40), 'campo desconocido');
  return object(SHAPE)(input, 'contenido');
}

// Formato según el idioma activo (fechas, horas, números, kg, km y moneda) con la API Intl
// del navegador, y traducción para las funciones puras (mappers) que arman textos de la vista.
// IdiomaService llama a configurarFormato() al iniciar y cada vez que cambia el idioma.

export type Traductor = (clave: string, params?: Record<string, unknown>) => string;

let idioma = 'es-419';
let traducir: Traductor = (clave) => clave;

/** Fija el idioma y la función de traducción (TranslateService.instant). */
export function configurarFormato(lang: string, fn: Traductor): void {
  idioma = lang;
  traducir = fn;
}

/** Idioma activo (BCP 47: es-419 o en-US). */
export const idiomaFormato = (): string => idioma;

/** Traduce una clave del diccionario con parámetros opcionales ({{n}}). */
export const t = (clave: string, params?: Record<string, unknown>): string => traducir(clave, params);

/** Número con el separador decimal del idioma (8.5 en es-419 y en-US). */
export const numero = (n: number | null | undefined, maxDecimales = 1, minDecimales = 0): string =>
  new Intl.NumberFormat(idioma, { maximumFractionDigits: maxDecimales, minimumFractionDigits: minDecimales }).format(Number(n ?? 0));

/** Cantidad con su unidad («8.5 kg»). */
export const cantidad = (n: number | null | undefined, unidad?: string | null): string => numero(n) + ' ' + (unidad || 'kg');

/** Distancia en kilómetros con un decimal («2.1 km»). */
export const distancia = (km: number): string => numero(km, 1, 1) + ' km';

/** Monto en soles (S/ 12.50). */
export const moneda = (n: number | null | undefined): string =>
  new Intl.NumberFormat(idioma, { style: 'currency', currency: 'PEN', currencyDisplay: 'narrowSymbol' }).format(Number(n ?? 0));

const aFecha = (valor: string | Date): Date => (valor instanceof Date ? valor : new Date(valor));

/** Fecha corta: 15/01/2030 (es-419) · 01/15/2030 (en-US). */
export const fechaCorta = (valor: string | Date): string =>
  new Intl.DateTimeFormat(idioma, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(aFecha(valor));

/** Día y mes: 15/01 (es-419) · 01/15 (en-US). */
export const diaMes = (valor: string | Date): string => {
  // Se parte de la fecha completa: sin año, Chrome da «15/1» en es-419 aunque se pida 2 dígitos.
  const partes = new Intl.DateTimeFormat(idioma, { day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(aFecha(valor));
  const separador = partes.find((p) => p.type === 'literal')?.value ?? '/';
  return partes.filter((p) => p.type === 'day' || p.type === 'month').map((p) => p.value).join(separador);
};

/** Hora: 14:05 (es-419) · 2:05 PM (en-US). */
export const hora = (valor: string | Date): string =>
  new Intl.DateTimeFormat(idioma, idioma.startsWith('en')
    ? { hour: 'numeric', minute: '2-digit', hourCycle: 'h12' }
    : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(aFecha(valor));

/** Hora en punto a partir de un número (8 → 08:00 · 8:00 AM). */
export const horaDelDia = (h: number): string => hora(new Date(2000, 0, 1, h, 0));

/** Tiempo relativo corto: «hace 5 min» · «5 min. ago». */
export const tiempoRelativo = (iso: string | null | undefined, ahora = Date.now()): string => {
  if (!iso) return '';
  const rtf = new Intl.RelativeTimeFormat(idioma, { numeric: 'always', style: 'short' });
  const mins = Math.max(1, Math.round((ahora - new Date(iso).getTime()) / 60000));
  if (mins < 60) return rtf.format(-mins, 'minute');
  if (mins < 60 * 24) return rtf.format(-Math.round(mins / 60), 'hour');
  return rtf.format(-Math.round(mins / 1440), 'day');
};

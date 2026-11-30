import es419 from '../../../public/i18n/es-419.json';
import enUS from '../../../public/i18n/en-US.json';

type Arbol = { [clave: string]: string | Arbol };

/** Lista de claves con puntos («acceso.campos.correo») y su texto. */
function aplanar(arbol: Arbol, prefijo = ''): Record<string, string> {
  return Object.entries(arbol).reduce<Record<string, string>>((acc, [k, v]) => {
    if (typeof v === 'string') acc[prefijo + k] = v;
    else Object.assign(acc, aplanar(v, prefijo + k + '.'));
    return acc;
  }, {});
}

const parametros = (texto: string): string[] => (texto.match(/\{\{\s*\w+\s*\}\}/g) ?? []).map((p) => p.replace(/\s/g, '')).sort();

// Los diccionarios de public/i18n deben tener exactamente las mismas claves.
describe('Diccionarios i18n (es-419 y en-US)', () => {
  const es = aplanar(es419 as Arbol);
  const en = aplanar(enUS as Arbol);

  it('tienen las mismas claves', () => {
    expect(Object.keys(en).filter((k) => !(k in es))).withContext('claves solo en en-US').toEqual([]);
    expect(Object.keys(es).filter((k) => !(k in en))).withContext('claves solo en es-419').toEqual([]);
  });

  it('ningún texto está vacío', () => {
    expect(Object.keys(es).filter((k) => !es[k].trim())).toEqual([]);
    expect(Object.keys(en).filter((k) => !en[k].trim())).toEqual([]);
  });

  it('cada traducción usa los mismos parámetros {{…}}', () => {
    const distintos = Object.keys(es).filter((k) => k in en && parametros(es[k]).join() !== parametros(en[k]).join());
    expect(distintos).toEqual([]);
  });
});

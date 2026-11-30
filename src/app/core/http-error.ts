import { HttpErrorResponse } from '@angular/common/http';
import { idiomaFormato, t } from './formato';

/** Mensaje del front por código HTTP (el back todavía responde en español). */
const POR_CODIGO: Record<number, string> = {
  400: 'errores.400',
  401: 'errores.401',
  403: 'errores.403',
  404: 'errores.404',
  409: 'errores.409',
  413: 'errores.413',
};

/**
 * Texto legible para el usuario a partir de un error HTTP del backend ({code, message}).
 * En español se muestra el mensaje concreto del back (400, 404, 409); en otro idioma, o si
 * el back no envía mensaje, se usa el mensaje traducido del front según el código.
 * 401, 403 y 5xx siempre usan el mensaje amable del front.
 */
export function errorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse || (err && typeof err === 'object' && 'status' in err)) {
    const e = err as HttpErrorResponse;
    if (e.status === 0) return t('errores.conexion');
    if (e.status >= 500) return t('errores.servidor');
    const msg = e.error?.message;
    const delBack = typeof msg === 'string' && msg ? msg.replace(/^[a-zA-Z]+: /, (m) => m.charAt(0).toUpperCase() + m.slice(1)) : '';
    if (delBack && ![401, 403].includes(e.status) && idiomaFormato().startsWith('es')) return delBack;
    const clave = POR_CODIGO[e.status] ?? (e.status >= 400 ? 'errores.400' : '');
    if (clave) return t(clave);
  }
  return t('errores.inesperado');
}

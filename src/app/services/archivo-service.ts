import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable, of, shareReplay } from 'rxjs';
import { environment } from '../../environments/environment';

/** Prefijo con el que el back devuelve las rutas de sus archivos (fotos y documentos). */
const PREFIJO_ARCHIVOS = '/api/v1/files/';

/**
 * Archivos del back (GET /files/{id}): fotos de perfil, de publicaciones y documentos.
 * Esa ruta exige el JWT, así que un <img src> directo no funciona: se piden con HttpClient
 * (el interceptor añade el token) y se muestran como URL local (blob:) en caché.
 */
@Injectable({ providedIn: 'root' })
export class ArchivoService {
  private http: HttpClient = inject(HttpClient);
  private cache = new Map<string, Observable<string>>();

  /** true si la ruta apunta al almacenamiento protegido del back. */
  esDelBack(ruta: string | null | undefined): boolean {
    return !!ruta && ruta.includes(PREFIJO_ARCHIVOS);
  }

  /** «/api/v1/files/x» → URL de la API del environment (en desarrollo, el back en :8088). */
  urlApi(ruta: string): string {
    return environment.apiUrl + '/files/' + ruta.slice(ruta.indexOf(PREFIJO_ARCHIVOS) + PREFIJO_ARCHIVOS.length);
  }

  get(ruta: string): Observable<Blob> {
    return this.http.get(this.urlApi(ruta), { responseType: 'blob' });
  }

  /**
   * URL que se puede poner en un <img>: las URL de datos o externas pasan tal cual; las del back
   * se descargan con el token. Si falla, emite '' (la vista muestra la inicial o un ícono).
   */
  urlSegura(ruta: string | null | undefined): Observable<string> {
    if (!ruta) return of('');
    if (!this.esDelBack(ruta)) return of(ruta);
    let url = this.cache.get(ruta);
    if (!url) {
      url = this.get(ruta).pipe(
        map((blob) => URL.createObjectURL(blob)),
        catchError(() => {
          this.cache.delete(ruta);
          return of('');
        }),
        shareReplay(1),
      );
      this.cache.set(ruta, url);
    }
    return url;
  }
}

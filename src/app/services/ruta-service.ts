import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { environment } from '../../environments/environment';
import { CrearRutaDTO, RutaDTO, RutaOptimizadaDTO, RutaResumenDTO } from '../model/ruta';
import { errorMessage } from '../core/http-error';

export type { RutaOptimizadaDTO } from '../model/ruta';

/** Origen de la ruta: el back exige coordenadas reales. Se usa el centro de Lima. */
export const ORIGEN_RUTA = { latitudOrigen: -12.0464, longitudOrigen: -77.0428 };

/**
 * Ruta de trabajo del reciclador. Las paradas de la ruta activa viven en memoria mientras dura la
 * sesión en la consola (para no perderlas al cambiar de pantalla); las rutas guardadas viven en el
 * back (POST/GET/DELETE /routes). La optimización la hace el back con OSRM (POST /routes/optimize).
 */
@Injectable({ providedIn: 'root' })
export class RutaService {
  private url = environment.apiUrl + '/routes';
  private http: HttpClient = inject(HttpClient);
  private listaCambio = new Subject<RutaResumenDTO[]>();
  private errorCambio = new Subject<string>();

  /** ids de las paradas en orden («a{publicación}» o «p{punto}»). */
  stops: string[] = [];
  /** La ruta se siembra una sola vez con los anuncios ya reclamados. */
  seeded = false;

  /** Ordena los puntos con OSRM. El back solo acepta ids de puntos de reciclaje. */
  optimizar(puntosIds: number[]): Observable<RutaOptimizadaDTO> {
    return this.http.post<RutaOptimizadaDTO>(this.url + '/optimize', { ...ORIGEN_RUTA, puntosIds });
  }

  // ---- Rutas guardadas (US 21, 22 y 23-EP3)
  insert(ruta: CrearRutaDTO): Observable<RutaDTO> {
    return this.http.post<RutaDTO>(this.url, ruta);
  }
  list(): Observable<RutaResumenDTO[]> {
    return this.http.get<RutaResumenDTO[]>(this.url);
  }
  listId(id: number): Observable<RutaDTO> {
    return this.http.get<RutaDTO>(this.url + '/' + id);
  }
  delete(id: number): Observable<unknown> {
    return this.http.delete(this.url + '/' + id);
  }

  setList(listaNueva: RutaResumenDTO[]): void {
    this.listaCambio.next(listaNueva);
  }
  getListaCambio(): Observable<RutaResumenDTO[]> {
    return this.listaCambio.asObservable();
  }
  /** Mensaje (ya traducido) cuando no se pudo cargar la lista de rutas guardadas. */
  getErrorCambio(): Observable<string> {
    return this.errorCambio.asObservable();
  }
  actualizarLista(): void {
    this.list().subscribe({
      next: (data) => this.setList(data),
      error: (err) => this.errorCambio.next(errorMessage(err)),
    });
  }

  removeStop(id: string): void {
    this.stops = this.stops.filter((s) => s !== id);
  }

  /** Vacía la ruta del usuario anterior (al entrar a la consola). */
  reset(): void {
    this.stops = [];
    this.seeded = false;
  }
}

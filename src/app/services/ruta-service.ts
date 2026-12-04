import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { environment } from '../../environments/environment';
import { CrearRutaDTO, RutaDTO, RutaOptimizadaDTO, RutaResumenDTO } from '../model/ruta';
import { errorMessage } from '../core/http-error';

export type { RutaOptimizadaDTO } from '../model/ruta';

/** Origen de la ruta en el back (latitud/longitud reales). */
export class OrigenRuta {
  latitudOrigen: number;
  longitudOrigen: number;
}

/** Origen de respaldo cuando no se puede leer la ubicación del reciclador: el centro de Lima. */
export const ORIGEN_RUTA: OrigenRuta = { latitudOrigen: -12.0464, longitudOrigen: -77.0428 };

/** El back ordena de 2 a 10 puntos de reciclaje (RutaRecoleccionServiceImpl.PARADAS_MIN/MAX). */
export const PUNTOS_MIN_OPTIMIZAR = 2;
export const PUNTOS_MAX_OPTIMIZAR = 10;

/** Recuadro de Lima Metropolitana: fuera de él la ubicación del navegador no sirve de origen. */
const LIMA = { minLat: -12.55, maxLat: -11.7, minLng: -77.25, maxLng: -76.6 };

/** true si la posición está dentro de Lima Metropolitana. */
export const enLima = (latitud: number, longitud: number): boolean =>
  latitud >= LIMA.minLat &&
  latitud <= LIMA.maxLat &&
  longitud >= LIMA.minLng &&
  longitud <= LIMA.maxLng;

/** Distancia y tiempo que calculó OSRM para un orden de paradas concreto. */
export class RutaOsrm {
  stops: string[];
  distanciaKm: number;
  minutos: number;
}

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
  /** Km y minutos de OSRM de la última optimización. Solo valen mientras `stops` siga en ese orden. */
  osrm: RutaOsrm | null = null;

  /** Ordena los puntos con OSRM desde `origen`. El back solo acepta ids de puntos de reciclaje. */
  optimizar(puntosIds: number[], origen: OrigenRuta = ORIGEN_RUTA): Observable<RutaOptimizadaDTO> {
    return this.http.post<RutaOptimizadaDTO>(this.url + '/optimize', { ...origen, puntosIds });
  }

  /** Km y minutos de OSRM si la ruta activa sigue exactamente en el orden optimizado; si no, null. */
  osrmVigente(): RutaOsrm | null {
    const o = this.osrm;
    if (!o || o.stops.length !== this.stops.length) return null;
    return o.stops.every((id, i) => id === this.stops[i]) ? o : null;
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
    this.osrm = null;
  }
}

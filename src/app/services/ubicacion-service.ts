import { inject, Injectable } from '@angular/core';
import { Observable, Subject, Subscription } from 'rxjs';
import { Delivery } from '../model/delivery';
import { SolicitudService } from './solicitud-service';

/** Estado de la ubicación compartida que ve el reciclador. */
export type EstadoUbicacion = 'inactiva' | 'compartiendo' | 'sin-permiso' | 'no-disponible';

/** Cada cuánto se envía la posición: el back la descarta a los 120 s. */
export const INTERVALO_UBICACION_MS = 30000;

/**
 * Seguimiento en tiempo real (24-EP3), lado del reciclador: mientras tenga recojos «En camino»,
 * lee la posición del navegador (con su permiso) y la envía con PUT /collection-requests/{id}/location.
 * Solo comparte durante el trayecto y deja de hacerlo al cerrar sesión o al completar las entregas.
 */
@Injectable({ providedIn: 'root' })
export class UbicacionService {
  private solicitudService: SolicitudService = inject(SolicitudService);
  private estadoCambio = new Subject<EstadoUbicacion>();
  private suscripcion: Subscription | null = null;
  private watchId: number | null = null;
  private enCamino: number[] = [];
  private ultimoEnvio = 0;

  estado: EstadoUbicacion = 'inactiva';

  getEstadoCambio(): Observable<EstadoUbicacion> {
    return this.estadoCambio.asObservable();
  }

  /**
   * Lee una sola vez la posición del navegador (con su permiso), por ejemplo para el origen de la ruta.
   * Emite null si el navegador no tiene geolocalización, el usuario no da permiso o tarda demasiado.
   */
  posicionActual(): Observable<{ latitud: number; longitud: number } | null> {
    return new Observable((obs) => {
      const geo = typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
      const fin = (valor: { latitud: number; longitud: number } | null) => {
        obs.next(valor);
        obs.complete();
      };
      if (!geo) {
        fin(null);
        return;
      }
      geo.getCurrentPosition(
        (pos) => fin({ latitud: Number(pos.coords.latitude.toFixed(6)), longitud: Number(pos.coords.longitude.toFixed(6)) }),
        () => fin(null),
        { enableHighAccuracy: false, maximumAge: 60000, timeout: 8000 },
      );
    });
  }

  /** Empieza a vigilar los recojos del reciclador (lo llama la consola al entrar). */
  vigilar(): void {
    if (this.suscripcion) return;
    this.suscripcion = this.solicitudService.getListaCambio().subscribe((filas) => this.revisar(filas));
  }

  /** Deja de vigilar y de compartir (al salir de la consola o cerrar sesión). */
  detener(): void {
    this.suscripcion?.unsubscribe();
    this.suscripcion = null;
    this.enCamino = [];
    this.apagar();
  }

  private revisar(filas: Delivery[]): void {
    this.enCamino = filas.filter((f) => f.state === 'En camino' && f.requestId).map((f) => f.requestId!);
    if (this.enCamino.length) this.encender();
    else this.apagar();
  }

  private encender(): void {
    if (this.watchId !== null) return;
    const geo = typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
    if (!geo) {
      this.cambiarEstado('no-disponible');
      return;
    }
    this.ultimoEnvio = 0;
    this.watchId = geo.watchPosition(
      (pos) => this.enviar(pos.coords.latitude, pos.coords.longitude),
      (err) => this.cambiarEstado(err.code === err.PERMISSION_DENIED ? 'sin-permiso' : 'no-disponible'),
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 },
    );
  }

  private apagar(): void {
    if (this.watchId !== null && typeof navigator !== 'undefined') navigator.geolocation?.clearWatch(this.watchId);
    this.watchId = null;
    this.cambiarEstado('inactiva');
  }

  /** Envía la posición a cada recojo en camino, como máximo cada INTERVALO_UBICACION_MS. */
  enviar(latitud: number, longitud: number, ahora = Date.now()): void {
    if (ahora - this.ultimoEnvio < INTERVALO_UBICACION_MS) return;
    this.ultimoEnvio = ahora;
    for (const id of this.enCamino) {
      this.solicitudService.actualizarUbicacion(id, { latitud: Number(latitud.toFixed(6)), longitud: Number(longitud.toFixed(6)) }).subscribe({
        next: () => this.cambiarEstado('compartiendo'),
        // Un fallo puntual (sin red, la entrega ya se cerró) no detiene el envío siguiente.
        error: () => undefined,
      });
    }
  }

  private cambiarEstado(estado: EstadoUbicacion): void {
    if (this.estado === estado) return;
    this.estado = estado;
    this.estadoCambio.next(estado);
  }
}

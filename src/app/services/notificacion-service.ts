import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { environment } from '../../environments/environment';
import { Notificacion, NotificacionDTO, NotificacionesNoLeidasDTO } from '../model/notificacion';
import { toNotificacion } from '../core/mappers';

/** Notificaciones del usuario (campana de la cabecera). */
@Injectable({ providedIn: 'root' })
export class NotificacionService {
  private url = environment.apiUrl + '/notifications';
  private http: HttpClient = inject(HttpClient);
  private listaCambio = new Subject<Notificacion[]>();
  private noLeidasCambio = new Subject<number>();

  list(): Observable<NotificacionDTO[]> {
    return this.http.get<NotificacionDTO[]>(this.url);
  }
  /** Cantidad de notificaciones sin leer, para la insignia de la campana. */
  unreadCount(): Observable<NotificacionesNoLeidasDTO> {
    return this.http.get<NotificacionesNoLeidasDTO>(this.url + '/unread-count');
  }
  read(id: number): Observable<unknown> {
    return this.http.patch(this.url + '/' + id + '/read', {});
  }
  readAll(): Observable<unknown> {
    return this.http.patch(this.url + '/read-all', {});
  }

  setList(listaNueva: Notificacion[]): void {
    this.listaCambio.next(listaNueva);
  }
  getListaCambio(): Observable<Notificacion[]> {
    return this.listaCambio.asObservable();
  }
  actualizarLista(): void {
    this.list().subscribe({
      next: (data) => this.setList(data.map(toNotificacion)),
      // Sin red no se cambia la lista que ya se muestra; la campana reintenta en su próximo ciclo.
      error: () => undefined,
    });
  }

  getNoLeidasCambio(): Observable<number> {
    return this.noLeidasCambio.asObservable();
  }
  actualizarNoLeidas(): void {
    this.unreadCount().subscribe({
      next: (r) => this.noLeidasCambio.next(Number(r?.cantidad ?? 0)),
      error: () => undefined,
    });
  }
}

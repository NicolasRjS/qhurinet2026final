import { ChangeDetectionStrategy, Component, EventEmitter, inject, Input, NgZone, OnDestroy, OnInit, Output } from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { TranslatePipe } from '@ngx-translate/core';
import { Delivery } from '../../model/delivery';
import { SeguimientoDTO } from '../../model/solicitud';
import { SolicitudService } from '../../services/solicitud-service';
import { project } from '../../core/mappers';
import { hora } from '../../core/formato';
import { errorMessage } from '../../core/http-error';
import { IconoComponent } from '../icono-component/icono-component';

/** Cada cuánto se consulta la posición del recolector. */
export const REFRESCO_SEGUIMIENTO_MS = 15000;

type EstadoSeguimiento = 'cargando' | 'ok' | 'sin-ubicacion' | 'error';

/**
 * Modal «Seguimiento del recolector» (24-EP3): consulta GET /collection-requests/{id}/tracking
 * al abrir y cada 15 s, y dibuja la última posición enviada por el reciclador y la dirección de
 * recojo sobre el lienzo del mapa. Si el reciclador aún no comparte su ubicación, el back
 * responde 409 y se muestra «esperando ubicación».
 */
@Component({
  selector: 'app-seguimiento-dialog-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [A11yModule, IconoComponent, TranslatePipe],
  templateUrl: './seguimiento-dialog-component.html',
  styleUrl: './seguimiento-dialog-component.css',
})
export class SeguimientoDialogComponent implements OnInit, OnDestroy {
  @Input() entrega: Delivery;
  @Output() cerrar = new EventEmitter<void>();

  solicitudService: SolicitudService = inject(SolicitudService);
  private zone: NgZone = inject(NgZone);
  private sondeo: ReturnType<typeof setInterval> | null = null;

  estado: EstadoSeguimiento = 'cargando';
  datos: SeguimientoDTO | null = null;
  /** Hora de la última posición recibida, en el formato del idioma. */
  actualizado = '';
  error = '';
  /** Posición (0-100) de la dirección de recojo y del recolector en el lienzo. */
  destino = { x: 80, y: 25 };
  marcador: { x: number; y: number } | null = null;
  private suscripcion: Subscription | null = null;

  ngOnInit(): void {
    const id = this.entrega?.requestId;
    if (!id) {
      this.estado = 'sin-ubicacion';
      return;
    }
    this.consultar(id);
    // Refresco periódico fuera de la zona de Angular (no revisa la vista en cada tick).
    this.zone.runOutsideAngular(() => {
      this.sondeo = setInterval(() => this.zone.run(() => this.consultar(id)), REFRESCO_SEGUIMIENTO_MS);
    });
  }

  ngOnDestroy(): void {
    if (this.sondeo) clearInterval(this.sondeo);
    this.suscripcion?.unsubscribe();
  }

  /** GET /tracking; si la consulta anterior sigue en curso, se reemplaza. */
  consultar(id: number): void {
    this.suscripcion?.unsubscribe();
    this.suscripcion = this.solicitudService.tracking(id).subscribe({
      next: (d) => this.aplicar(d),
      error: (e) => this.fallo(e),
    });
  }

  private aplicar(d: SeguimientoDTO): void {
    this.datos = d;
    this.estado = 'ok';
    this.error = '';
    if (d.latitudDestino != null && d.longitudDestino != null) this.destino = project(Number(d.latitudDestino), Number(d.longitudDestino));
    this.marcador = d.latitudActual != null && d.longitudActual != null ? project(Number(d.latitudActual), Number(d.longitudActual)) : null;
    this.actualizado = d.fechaActualizacion ? hora(d.fechaActualizacion) : '';
  }

  private fallo(e: unknown): void {
    // 409: el recolector aún no envía su ubicación (o ya no está en camino). No es un error de la app.
    if ((e as HttpErrorResponse)?.status === 409) {
      this.estado = 'sin-ubicacion';
      this.marcador = null;
      return;
    }
    this.estado = 'error';
    this.error = errorMessage(e);
  }

  /** Clave del texto de estado. */
  textoEstado(): string {
    if (this.estado === 'cargando') return 'seguimiento.cargando';
    if (this.estado === 'sin-ubicacion') return 'seguimiento.sinUbicacion';
    if (this.estado === 'error') return 'seguimiento.sinActualizar';
    return this.actualizado ? 'seguimiento.enCaminoHora' : 'estados.enCamino';
  }

  /** Línea del recolector a la dirección, en las coordenadas del SVG (1000 × 700). */
  trazo(): string {
    const m = this.marcador;
    return m ? `M${m.x * 10} ${m.y * 7} L${this.destino.x * 10} ${this.destino.y * 7}` : '';
  }
}

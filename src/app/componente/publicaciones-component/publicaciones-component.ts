import { ChangeDetectionStrategy, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { Delivery, DeliveryAction } from '../../model/delivery';
import { PublicacionService } from '../../services/publicacion-service';
import { SolicitudService } from '../../services/solicitud-service';
import { NotificacionService } from '../../services/notificacion-service';
import { IdiomaService } from '../../services/idioma-service';
import { isClosed } from '../../core/entregas';
import { DeliveryTab } from '../../core/mappers';
import { errorMessage } from '../../core/http-error';
import { AccionFila, TablaEntregasComponent } from '../tabla-entregas-component/tabla-entregas-component';
import { ResumenMesComponent } from '../resumen-mes-component/resumen-mes-component';
import { AccionDialogComponent } from '../accion-dialog-component/accion-dialog-component';
import { SeguimientoDialogComponent } from '../seguimiento-dialog-component/seguimiento-dialog-component';
import { ValorarDialogComponent } from '../valorar-dialog-component/valorar-dialog-component';
import { EditarPublicacionDialogComponent } from '../editar-publicacion-dialog-component/editar-publicacion-dialog-component';
import { TranslatePipe } from '@ngx-translate/core';

/** Pantalla Anuncios del generador: tabla de publicaciones, resumen del mes y sus diálogos. */
@Component({
  selector: 'app-publicaciones-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [TablaEntregasComponent, ResumenMesComponent, AccionDialogComponent, SeguimientoDialogComponent, ValorarDialogComponent, EditarPublicacionDialogComponent, TranslatePipe],
  templateUrl: './publicaciones-component.html',
  styleUrl: './publicaciones-component.css',
})
export class PublicacionesComponent implements OnInit, OnDestroy {
  publicacionService: PublicacionService = inject(PublicacionService);
  solicitudService: SolicitudService = inject(SolicitudService);
  notificacionService: NotificacionService = inject(NotificacionService);
  idiomaService: IdiomaService = inject(IdiomaService);
  router: Router = inject(Router);
  route: ActivatedRoute = inject(ActivatedRoute);

  filas: Delivery[] = [];
  /** true hasta recibir la primera lista (estado de carga). */
  cargando = true;
  /** Clave de un aviso pendiente (p. ej. la foto del anuncio no se pudo subir). */
  aviso = '';
  /** Publicación abierta en el diálogo «Ver / editar anuncio». */
  entregaEditar: Delivery | null = null;
  pestana: DeliveryTab = 'activos';
  error = '';
  dialogo: DeliveryAction | null = null;
  entregaAccion: Delivery | null = null;
  entregaSeguimiento: Delivery | null = null;
  entregaValorar: Delivery | null = null;

  private suscripcion: Subscription;

  ngOnInit(): void {
    const tab = this.route.snapshot.queryParamMap.get('tab');
    if (tab === 'activos' || tab === 'completados' || tab === 'cancelados') this.pestana = tab;
    this.aviso = this.publicacionService.aviso;
    this.publicacionService.aviso = '';
    this.suscripcion = this.publicacionService.getListaCambio().subscribe((data) => {
      this.filas = data;
      this.cargando = false;
    });
    this.suscripcion.add(this.publicacionService.getErrorCambio().subscribe((m) => {
      this.cargando = false;
      this.error = m;
    }));
    // Kilos, «Publicado hace…» y ventanas se arman con el idioma activo.
    this.suscripcion.add(this.idiomaService.getIdiomaCambio().subscribe(() => this.publicacionService.actualizarLista()));
    this.publicacionService.actualizarLista();
  }

  ngOnDestroy(): void {
    this.suscripcion?.unsubscribe();
  }

  buscar(id: string): Delivery | undefined {
    return this.filas.find((f) => f.id === id);
  }

  onAccion(a: AccionFila): void {
    const row = this.buscar(a.id);
    if (!row) return;
    this.error = '';
    switch (a.tipo) {
      case 'chat':
        if (row.thread) this.router.navigate(['/app', 'chats'], { queryParams: { thread: row.thread } });
        break;
      case 'reprogramar':
      case 'cancelar':
        if (!isClosed(row)) {
          this.dialogo = a.tipo;
          this.entregaAccion = row;
        }
        break;
      case 'prioridad':
        if (row.requestId) {
          this.solicitudService.setPriority(row.requestId, !row.priority).subscribe({ next: () => this.recargar(), error: (e) => (this.error = errorMessage(e)) });
        }
        break;
      case 'seguir':
        if (row.state === 'En camino') this.entregaSeguimiento = row;
        break;
      case 'ver':
        // Ver el anuncio; si sigue disponible, también editarlo y cambiar su foto.
        if (row.publicationId) this.entregaEditar = row;
        break;
      case 'valorar':
        // El generador valora al reciclador de una publicación ya completada.
        if (row.state === 'Completado' && row.requestId) this.entregaValorar = row;
        break;
    }
  }

  /** El anuncio se guardó en el servidor: se refresca la tabla. */
  onEditado(): void {
    this.entregaEditar = null;
    this.recargar();
  }

  cerrarDialogo(): void {
    this.dialogo = null;
    this.entregaAccion = null;
  }

  onCompletado(): void {
    this.cerrarDialogo();
    this.recargar();
  }

  private recargar(): void {
    this.publicacionService.actualizarLista();
    this.notificacionService.actualizarLista();
  }
}

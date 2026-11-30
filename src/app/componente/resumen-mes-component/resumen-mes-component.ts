import { ChangeDetectionStrategy, Component, inject, Input, OnDestroy, OnInit } from '@angular/core';
import { forkJoin, Subscription } from 'rxjs';
import { TranslatePipe } from '@ngx-translate/core';
import { ReporteService } from '../../services/reporte-service';
import { SolicitudService } from '../../services/solicitud-service';
import { PublicacionService } from '../../services/publicacion-service';
import { IdiomaService } from '../../services/idioma-service';
import { MaterialMes, ResumenMes } from '../../model/reporte';
import { MATERIALS } from '../../model/material';
import { fmtNum, matKey, nombreMaterial } from '../../core/mappers';
import { numero } from '../../core/formato';
import { isoDate } from '../../core/utilidades';
import { errorMessage } from '../../core/http-error';

/** Resumen del mes con datos reales del backend (GET /reports/summary y /reports/materials). */
@Component({
  selector: 'app-resumen-mes-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [TranslatePipe],
  templateUrl: './resumen-mes-component.html',
  styleUrl: './resumen-mes-component.css',
})
export class ResumenMesComponent implements OnInit, OnDestroy {
  /** Claves de las etiquetas de kilos y de cantidad. */
  @Input() kgLabel = 'resumenMes.kgRecuperados';
  @Input() countLabel = 'resumenMes.recojos';

  reporteService: ReporteService = inject(ReporteService);
  solicitudService: SolicitudService = inject(SolicitudService);
  publicacionService: PublicacionService = inject(PublicacionService);
  idiomaService: IdiomaService = inject(IdiomaService);

  resumen: ResumenMes | null = null;
  /** Error al cargar el resumen (ya traducido). */
  error = '';
  materiales: MaterialMes[] = [];
  private suscripciones: Subscription[] = [];

  ngOnInit(): void {
    this.cargar();
    // Cada vez que cambian las entregas (se completó o canceló una) se recalcula el mes.
    this.suscripciones.push(this.solicitudService.getListaCambio().subscribe(() => this.cargar()));
    this.suscripciones.push(this.publicacionService.getListaCambio().subscribe(() => this.cargar()));
    this.suscripciones.push(this.idiomaService.getIdiomaCambio().subscribe(() => this.cargar()));
  }

  ngOnDestroy(): void {
    this.suscripciones.forEach((s) => s.unsubscribe());
  }

  cargar(): void {
    const hoy = new Date();
    const desde = isoDate(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
    const hasta = isoDate(hoy);
    forkJoin([this.reporteService.summary(desde, hasta), this.reporteService.materials(desde, hasta)]).subscribe({
      next: ([r, m]) => {
        this.error = '';
        this.resumen = {
          kg: fmtNum(r.kgTotales),
          total: numero(r.totalRecojos ?? 0, 0),
          rating: r.calificacionPromedio != null ? numero(r.calificacionPromedio, 1, 1) : '—',
          compliance: r.cumplimiento != null ? numero(Math.round(Number(r.cumplimiento)), 0) + '%' : '—',
        };
        const max = Math.max(1, ...m.map((x) => Number(x.kilos)));
        this.materiales = m.map((x) => ({
          label: nombreMaterial(x.material),
          kg: fmtNum(x.kilos) + ' kg',
          pct: Math.round((Number(x.kilos) / max) * 100),
          color: MATERIALS[matKey(x.material)]?.color ?? '#a3d24a',
        }));
      },
      error: (err) => (this.error = errorMessage(err)),
    });
  }
}

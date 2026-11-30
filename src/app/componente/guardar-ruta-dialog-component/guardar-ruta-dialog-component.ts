import { ChangeDetectionStrategy, Component, EventEmitter, inject, Input, Output } from '@angular/core';
import { RutaDTO } from '../../model/ruta';
import { RutaService } from '../../services/ruta-service';
import { todayDate } from '../../core/utilidades';
import { errorMessage } from '../../core/http-error';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { A11yModule } from '@angular/cdk/a11y';
import { TranslatePipe } from '@ngx-translate/core';

/**
 * Modal «Guardar ruta» (US 21-EP3): nombre obligatorio y al menos un punto de reciclaje.
 * Guarda en el back con POST /routes; el back solo guarda puntos (no anuncios).
 */
@Component({
  selector: 'app-guardar-ruta-dialog-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ReactiveFormsModule, A11yModule, TranslatePipe],
  templateUrl: './guardar-ruta-dialog-component.html',
  styleUrl: './guardar-ruta-dialog-component.css',
})
export class GuardarRutaDialogComponent {
  /** Resumen de la ruta («3 paradas · 2,1 km · 12 min»). */
  @Input() resumen = '';
  /** Ids de los puntos de reciclaje de la ruta activa, en orden. */
  @Input() puntos: number[] = [];
  /** La ruta incluye anuncios (no se guardan). */
  @Input() conAnuncios = false;
  @Input() distanciaKm = 0;
  @Input() minutos = 0;
  /** Se emite con la ruta ya guardada en el servidor. */
  @Output() guardada = new EventEmitter<RutaDTO>();
  @Output() cerrar = new EventEmitter<void>();

  fb: FormBuilder = inject(FormBuilder);
  rutaService: RutaService = inject(RutaService);
  form: FormGroup = this.fb.group({
    nombre: ['', Validators.required],
    descripcion: [''],
  });
  /** Clave del mensaje de error o texto del servidor. */
  error = '';
  /** Evita el doble envío mientras se guarda. */
  guardando = false;

  confirmar(): void {
    if (this.guardando) return;
    const nombre = String(this.form.value.nombre ?? '').trim();
    if (!nombre) {
      this.error = 'guardarRuta.errores.nombre';
      return;
    }
    if (!this.puntos.length) {
      this.error = this.conAnuncios ? 'guardarRuta.errores.sinPuntos' : 'guardarRuta.errores.sinParadas';
      return;
    }
    this.guardando = true;
    this.error = '';
    this.rutaService.insert({
      nombre: nombre.slice(0, 60),
      descripcion: String(this.form.value.descripcion ?? '').trim().slice(0, 240),
      fechaRuta: todayDate(),
      // El back acepta de 0 a 9999.99 km con dos decimales.
      distanciaTotalKm: Math.min(9999.99, Math.round(this.distanciaKm * 100) / 100),
      tiempoEstimadoMin: Math.max(0, Math.round(this.minutos)),
      paradas: this.puntos.map((id, i) => ({ puntoReciclajeId: id, orden: i + 1 })),
    }).subscribe({
      next: (ruta) => {
        this.guardando = false;
        this.guardada.emit(ruta);
      },
      error: (e) => {
        this.guardando = false;
        this.error = errorMessage(e);
      },
    });
  }
}

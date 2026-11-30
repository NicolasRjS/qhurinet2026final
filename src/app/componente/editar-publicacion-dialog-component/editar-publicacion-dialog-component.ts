import { ChangeDetectionStrategy, Component, EventEmitter, inject, Input, OnInit, Output } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { A11yModule } from '@angular/cdk/a11y';
import { AsyncPipe } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Delivery, SLOT_OPTIONS, TIME_SLOTS } from '../../model/delivery';
import { PublicacionDTO } from '../../model/publicacion';
import { DISTRICTS } from '../../model/distrito';
import { PublicacionService } from '../../services/publicacion-service';
import { ArchivoPipe } from '../../core/archivo-pipe';
import { nombreMaterial } from '../../core/mappers';
import { fechaCorta, moneda, numero } from '../../core/formato';
import { readFile, todayDate, validDate } from '../../core/utilidades';
import { errorMessage } from '../../core/http-error';

/**
 * Modal «Ver anuncio» del generador. Muestra la publicación (GET /publications/{id}) y, si sigue
 * disponible, permite editarla (PUT /publications/{id}, 05-EP1) y subir o quitar su foto
 * (POST / DELETE /publications/{id}/photo). Reclamada, recolectada o cancelada: solo lectura.
 */
@Component({
  selector: 'app-editar-publicacion-dialog-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ReactiveFormsModule, A11yModule, AsyncPipe, TranslatePipe, ArchivoPipe],
  templateUrl: './editar-publicacion-dialog-component.html',
  styleUrl: './editar-publicacion-dialog-component.css',
})
export class EditarPublicacionDialogComponent implements OnInit {
  @Input() entrega: Delivery;
  /** Se emite cuando el anuncio quedó guardado en el servidor. */
  @Output() guardado = new EventEmitter<void>();
  @Output() cerrar = new EventEmitter<void>();

  fb: FormBuilder = inject(FormBuilder);
  publicacionService: PublicacionService = inject(PublicacionService);
  translate: TranslateService = inject(TranslateService);

  readonly hoy = todayDate();
  readonly franjas = SLOT_OPTIONS;
  readonly distritos = Object.keys(DISTRICTS);

  form: FormGroup = this.fb.group({
    cantidad: ['', Validators.required],
    fecha: ['', Validators.required],
    franja: [TIME_SLOTS[0], Validators.required],
    direccion: ['', Validators.required],
    distrito: ['San Isidro'],
    nota: ['', Validators.maxLength(200)],
  });

  publicacion: PublicacionDTO | null = null;
  cargando = true;
  /** Error de carga (ya traducido). */
  errorCarga = '';
  /** Claves o textos de error por campo, y del servidor en «form». */
  errores: Record<string, string> = {};
  guardando = false;
  subiendoFoto = false;
  aviso = '';

  ngOnInit(): void {
    this.cargar();
  }

  private cargar(): void {
    const id = this.entrega?.publicationId;
    if (!id) return;
    this.cargando = true;
    this.publicacionService.listId(id).subscribe({
      next: (p) => {
        this.cargando = false;
        this.publicacion = p;
        this.form.reset({
          cantidad: String(p.cantidad ?? ''),
          fecha: (p.fechaDisponibilidad ?? '').slice(0, 10),
          franja: TIME_SLOTS.includes(p.franjaHoraria ?? '') ? p.franjaHoraria : TIME_SLOTS[0],
          direccion: p.direccion ?? '',
          distrito: p.distrito && DISTRICTS[p.distrito] ? p.distrito : 'San Isidro',
          nota: p.descripcion ?? '',
        });
        if (!this.editable()) this.form.disable();
      },
      error: (e) => {
        this.cargando = false;
        this.errorCarga = errorMessage(e);
      },
    });
  }

  /** Solo una publicación disponible (aún sin reclamar) se puede editar. */
  editable(): boolean {
    return this.publicacion?.estado === 'disponible';
  }

  // ---- Datos de solo lectura
  material(): string {
    return nombreMaterial(this.publicacion?.categoriaMaterialNombre);
  }
  cantidadTexto(): string {
    return this.publicacion ? numero(this.publicacion.cantidad) + ' ' + (this.publicacion.unidadMedida || 'kg') : '';
  }
  fechaTexto(): string {
    return this.publicacion?.fechaDisponibilidad ? fechaCorta(this.publicacion.fechaDisponibilidad.slice(0, 10) + 'T00:00:00') : '—';
  }
  pagoTexto(): string {
    const p = this.publicacion;
    return p?.montoPago != null ? moneda(p.montoPago) + (p.metodoPago ? ' · ' + this.translate.instant('pagos.tipos.' + p.metodoPago) : '') : this.translate.instant('pagos.opciones.sinPago');
  }

  limpiarError(campo: string): void {
    this.errores = { ...this.errores, [campo]: '', form: '' };
  }

  guardar(): void {
    const p = this.publicacion;
    if (!p || !this.editable() || this.guardando) return;
    const v = this.form.getRawValue();
    const cantidad = parseFloat(String(v.cantidad ?? '').replace(',', '.'));
    const errores: Record<string, string> = {};
    if (!(cantidad > 0)) errores['cantidad'] = 'publicar.errores.cantidadPositiva';
    if (!validDate(v.fecha) || v.fecha < this.hoy) errores['fecha'] = 'publicar.errores.fecha';
    if (!String(v.direccion ?? '').trim()) errores['direccion'] = 'publicar.errores.direccion';
    if (String(v.nota ?? '').length > 200) errores['nota'] = 'editarPublicacion.errores.nota';
    if (Object.keys(errores).length) {
      this.errores = errores;
      return;
    }
    const cambioDistrito = v.distrito !== p.distrito;
    const coords = DISTRICTS[v.distrito] ?? DISTRICTS['San Isidro'];
    this.guardando = true;
    this.publicacionService.update(p.id, {
      cantidad,
      descripcion: String(v.nota ?? '').trim(),
      direccion: String(v.direccion).trim(),
      fechaDisponibilidad: v.fecha,
      franjaHoraria: v.franja,
      montoPago: p.montoPago,
      metodoPago: p.metodoPago,
      categoriaMaterialId: p.categoriaMaterialId,
      unidadMedida: p.unidadMedida || 'kg',
      distrito: v.distrito,
      latitud: cambioDistrito || p.latitud == null ? coords.lat : p.latitud,
      longitud: cambioDistrito || p.longitud == null ? coords.lng : p.longitud,
    }).subscribe({
      next: () => {
        this.guardando = false;
        this.guardado.emit();
      },
      error: (e) => {
        this.guardando = false;
        this.errores = { form: errorMessage(e) };
      },
    });
  }

  /** Sube o reemplaza la foto (POST /publications/{id}/photo). */
  onFoto(event: Event): void {
    const p = this.publicacion;
    if (!p || !this.editable()) return;
    readFile(event.target as HTMLInputElement, (_nombre, url, file) => {
      if (!url) {
        this.errores = { foto: 'editarPublicacion.errores.foto' };
        return;
      }
      this.subiendoFoto = true;
      this.errores = {};
      this.publicacionService.subirFoto(p.id, file).subscribe({
        next: (r) => {
          this.subiendoFoto = false;
          this.publicacion = { ...p, fotoUrl: r.fotoUrl };
          this.aviso = 'editarPublicacion.fotoActualizada';
        },
        error: (e) => {
          this.subiendoFoto = false;
          this.errores = { foto: errorMessage(e) };
        },
      });
    });
  }

  /** Quita la foto (DELETE /publications/{id}/photo). */
  quitarFoto(): void {
    const p = this.publicacion;
    if (!p || !this.editable() || this.subiendoFoto) return;
    this.subiendoFoto = true;
    this.publicacionService.eliminarFoto(p.id).subscribe({
      next: () => {
        this.subiendoFoto = false;
        this.publicacion = { ...p, fotoUrl: null };
        this.aviso = 'editarPublicacion.fotoQuitada';
      },
      error: (e) => {
        this.subiendoFoto = false;
        this.errores = { foto: errorMessage(e) };
      },
    });
  }
}

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, map, of, switchMap } from 'rxjs';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { REPORT_CATEGORIES, TICKET_CATEGORIES } from '../../model/support';
import { TicketSoporteService } from '../../services/ticket-soporte-service';
import { readFile } from '../../core/utilidades';
import { errorMessage } from '../../core/http-error';

/** Tarjeta «Reportar un caso»: categoría, descripción y evidencia opcional (crea un ticket). */
@Component({
  selector: 'app-reportar-caso-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ReactiveFormsModule, TranslatePipe],
  templateUrl: './reportar-caso-component.html',
  styleUrl: './reportar-caso-component.css',
})
export class ReportarCasoComponent {
  fb: FormBuilder = inject(FormBuilder);
  ticketService: TicketSoporteService = inject(TicketSoporteService);
  translate: TranslateService = inject(TranslateService);

  /** Valores de categoría del back y la clave de su etiqueta. */
  readonly categorias = REPORT_CATEGORIES;
  readonly etiquetas = TICKET_CATEGORIES;
  categoria = REPORT_CATEGORIES[0];
  form: FormGroup = this.fb.group({ texto: ['', [Validators.required, Validators.maxLength(500)]] });
  nombreArchivo = '';
  error = '';
  aviso = '';
  /** Evita el doble envío mientras se crea el ticket. */
  enviando = false;
  private archivo: File | null = null;

  onArchivo(event: Event): void {
    readFile(event.target as HTMLInputElement, (nombre, _url, file) => {
      this.nombreArchivo = nombre;
      this.archivo = file;
    });
  }

  quitarArchivo(): void {
    this.nombreArchivo = '';
    this.archivo = null;
  }

  enviar(): void {
    if (this.enviando) return;
    const texto = String(this.form.value.texto ?? '').trim();
    if (!texto) {
      this.error = this.translate.instant('reportarCaso.errores.texto');
      return;
    }
    const archivo = this.archivo;
    this.enviando = true;
    this.ticketService.insert({ categoria: this.categoria, asunto: texto.slice(0, 80), descripcion: texto }).pipe(
      switchMap((t) => (archivo ? this.ticketService.uploadEvidence(t.id, archivo).pipe(map(() => t), catchError(() => of(t))) : of(t))),
    ).subscribe({
      next: (t) => {
        this.enviando = false;
        this.form.reset({ texto: '' });
        this.quitarArchivo();
        this.error = '';
        this.aviso = this.translate.instant('reportarCaso.creado', { id: t.id });
        this.ticketService.actualizarLista();
      },
      error: (e) => {
        this.enviando = false;
        this.error = errorMessage(e);
      },
    });
  }
}

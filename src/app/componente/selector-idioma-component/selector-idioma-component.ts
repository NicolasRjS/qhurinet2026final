import { ChangeDetectionStrategy, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { TranslatePipe } from '@ngx-translate/core';
import { IDIOMAS, IdiomaService } from '../../services/idioma-service';

let siguienteId = 0;

/**
 * Selector de idioma (es-419 / en-US). Un <select> nativo con su <label>: se usa con
 * teclado y lector de pantalla sin trucos. Cada opción declara su `lang`.
 */
@Component({
  selector: 'app-selector-idioma-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ReactiveFormsModule, TranslatePipe],
  templateUrl: './selector-idioma-component.html',
  styleUrl: './selector-idioma-component.css',
})
export class SelectorIdiomaComponent implements OnInit, OnDestroy {
  idiomaService: IdiomaService = inject(IdiomaService);

  readonly idiomas = IDIOMAS;
  readonly id = 'selector-idioma-' + siguienteId++;
  control = new FormControl<string>(this.idiomaService.idioma, { nonNullable: true });
  private suscripciones: Subscription[] = [];

  ngOnInit(): void {
    this.control.setValue(this.idiomaService.idioma, { emitEvent: false });
    this.suscripciones.push(
      this.control.valueChanges.subscribe((lang) => this.idiomaService.cambiar(lang)),
      // Si otro selector cambia el idioma, este se mantiene sincronizado.
      this.idiomaService.getIdiomaCambio().subscribe((lang) => this.control.setValue(lang, { emitEvent: false })),
    );
  }

  ngOnDestroy(): void {
    this.suscripciones.forEach((s) => s.unsubscribe());
  }
}

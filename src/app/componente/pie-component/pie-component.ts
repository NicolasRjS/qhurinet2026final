import { ChangeDetectionStrategy, Component, inject, Input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { IdiomaService } from '../../services/idioma-service';
import { urlTerminos } from '../../core/enlaces';

/**
 * Pie de página con el enlace a los Términos y Condiciones de la landing (pestaña nueva,
 * en el idioma activo). Se usa en el acceso (login y registro) y en la consola.
 */
@Component({
  selector: 'app-pie-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [TranslatePipe],
  templateUrl: './pie-component.html',
  styleUrl: './pie-component.css',
})
export class PieComponent {
  /** «claro» sobre fondo gris claro (consola y acceso). */
  @Input() tema: 'claro' | 'oscuro' = 'claro';

  idiomaService: IdiomaService = inject(IdiomaService);
  readonly anio = new Date().getFullYear();

  /** URL de los Términos con el idioma activo (?lang=es-419 | en-US). */
  terminos(): string {
    return urlTerminos(this.idiomaService.idioma);
  }
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LogoComponent } from '../logo-component/logo-component';
import { SelectorIdiomaComponent } from '../selector-idioma-component/selector-idioma-component';
import { PieComponent } from '../pie-component/pie-component';

/**
 * Marco de la pantalla de acceso: panel izquierdo oscuro con la marca y el lema,
 * y a la derecha el selector de idioma, el formulario (login o registro) del router y el pie
 * con el enlace a los Términos y Condiciones.
 */
@Component({
  selector: 'app-acceso-layout-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterOutlet, LogoComponent, SelectorIdiomaComponent, PieComponent, TranslatePipe],
  templateUrl: './acceso-layout-component.html',
  styleUrl: './acceso-layout-component.css',
})
export class AccesoLayoutComponent {
  /** Lleva el foco al formulario (con <base href> un «#contenido» recargaría la app). */
  saltar(event: Event): void {
    event.preventDefault();
    document.getElementById('contenido')?.focus();
  }
}

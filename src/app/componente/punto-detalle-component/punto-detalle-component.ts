import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PuntoMapa } from '../../model/point';
import { IconoComponent } from '../icono-component/icono-component';

/** Panel lateral con el detalle de un punto de reciclaje y el botón «Agregar a ruta». */
@Component({
  selector: 'app-punto-detalle-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [IconoComponent, TranslatePipe],
  templateUrl: './punto-detalle-component.html',
  styleUrl: './punto-detalle-component.css',
})
export class PuntoDetalleComponent implements AfterViewInit {
  @ViewChild('titulo') titulo: ElementRef<HTMLElement>;
  @Input() punto: PuntoMapa;
  /** Error (ya traducido) si no se pudo actualizar el detalle desde el servidor. */
  @Input() error = '';
  @Output() cerrar = new EventEmitter<void>();
  @Output() agregar = new EventEmitter<string>();

  /** Al abrir el detalle el foco pasa al nombre del punto; Escape lo cierra. */
  ngAfterViewInit(): void {
    this.titulo?.nativeElement.focus();
  }
}

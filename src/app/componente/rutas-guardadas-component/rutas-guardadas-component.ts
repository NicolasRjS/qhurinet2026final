import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { RutaGuardadaVista } from '../../model/ad';

/** Panel lateral «Rutas guardadas»: cargar o eliminar una ruta. */
@Component({
  selector: 'app-rutas-guardadas-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [TranslatePipe],
  templateUrl: './rutas-guardadas-component.html',
  styleUrl: './rutas-guardadas-component.css',
})
export class RutasGuardadasComponent implements AfterViewInit {
  @ViewChild('titulo') titulo: ElementRef<HTMLElement>;
  @Input() rutas: RutaGuardadaVista[] = [];
  @Input() cargando = false;
  /** Error (ya traducido) al listar, cargar o eliminar. */
  @Input() error = '';
  /** Ruta que espera confirmación para eliminarse. */
  confirmarId: number | null = null;
  @Output() cerrar = new EventEmitter<void>();
  @Output() cargar = new EventEmitter<RutaGuardadaVista>();
  @Output() eliminar = new EventEmitter<RutaGuardadaVista>();

  pedirConfirmacion(r: RutaGuardadaVista): void {
    this.confirmarId = r.id;
  }

  confirmarEliminar(r: RutaGuardadaVista): void {
    this.confirmarId = null;
    this.eliminar.emit(r);
  }

  /** Al abrir el panel el foco pasa a su título; Escape lo cierra. */
  ngAfterViewInit(): void {
    this.titulo?.nativeElement.focus();
  }
}

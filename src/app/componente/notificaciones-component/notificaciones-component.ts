import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Notificacion } from '../../model/notificacion';

/** Panel desplegable de notificaciones de la cabecera. */
@Component({
  selector: 'app-notificaciones-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [TranslatePipe],
  templateUrl: './notificaciones-component.html',
  styleUrl: './notificaciones-component.css',
})
export class NotificacionesComponent implements AfterViewInit {
  @ViewChild('titulo') titulo: ElementRef<HTMLElement>;
  @Input() notificaciones: Notificacion[] = [];
  @Output() marcar = new EventEmitter<string>();
  @Output() marcarTodas = new EventEmitter<void>();
  @Output() cerrar = new EventEmitter<void>();

  /** Al abrir el panel, el foco pasa a su título (Escape lo cierra y vuelve a la campana). */
  ngAfterViewInit(): void {
    this.titulo?.nativeElement.focus();
  }

  sinLeer(): number {
    return this.notificaciones.filter((n) => !n.read).length;
  }
}

import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Delivery, DeliveryRow, estadoClave } from '../../model/delivery';
import { DeliveryTab, stateTab } from '../../core/mappers';
import { toRow } from '../../core/entregas';

/** Acción pedida desde una fila de la tabla. */
export class AccionFila {
  tipo: 'chat' | 'ver' | 'valorar' | 'escanear' | 'coordinar' | 'iniciar' | 'seguir' | 'reprogramar' | 'cancelar' | 'prioridad';
  id: string;
}

/**
 * Tabla de entregas compartida por Recojos (reciclador) y Anuncios (generador).
 * El modo cambia encabezados y el ícono central (QR en recojos, Ver anuncio en anuncios).
 * La pantalla que la usa decide qué hacer con cada acción (@Output accion).
 */
@Component({
  selector: 'app-tabla-entregas-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [TranslatePipe],
  templateUrl: './tabla-entregas-component.html',
  styleUrl: './tabla-entregas-component.css',
})
export class TablaEntregasComponent implements OnChanges {
  @Input() filas: Delivery[] = [];
  @Input() modo: 'recojos' | 'anuncios' = 'recojos';
  @Input() pestana: DeliveryTab = 'activos';
  @Output() accion = new EventEmitter<AccionFila>();

  pestanas: { key: DeliveryTab; label: string; count: number }[] = [];
  visibles: DeliveryRow[] = [];
  menuFila: string | null = null;
  readonly estadoClave = estadoClave;

  ngOnChanges(): void {
    this.actualizarVista();
  }

  idPestana(tab: DeliveryTab): string {
    return 'pestana-' + this.modo + '-' + tab;
  }
  idPanel(): string {
    return 'panel-' + this.modo;
  }
  /** Clave del nombre de la pestaña activa (para el nombre accesible de la tabla). */
  etiquetaPestana(): string {
    return 'tablaEntregas.pestanas.' + this.pestana;
  }

  /** Teclado del patrón ARIA tabs: ← → Inicio Fin cambian de pestaña y mueven el foco. */
  teclaPestana(event: KeyboardEvent): void {
    const claves: DeliveryTab[] = this.pestanas.map((t) => t.key);
    const i = claves.indexOf(this.pestana);
    const destino = event.key === 'ArrowRight' ? claves[(i + 1) % claves.length]
      : event.key === 'ArrowLeft' ? claves[(i - 1 + claves.length) % claves.length]
      : event.key === 'Home' ? claves[0]
      : event.key === 'End' ? claves[claves.length - 1] : null;
    if (!destino) return;
    event.preventDefault();
    this.cambiarPestana(destino);
    setTimeout(() => document.getElementById(this.idPestana(destino))?.focus());
  }

  /** Cambia la pestaña (Activos / Completados / Cancelados) y cierra el menú abierto. */
  cambiarPestana(tab: DeliveryTab): void {
    this.pestana = tab;
    this.menuFila = null;
    this.actualizarVista();
  }

  toggleMenu(id: string): void {
    this.menuFila = this.menuFila === id ? null : id;
  }

  emitir(tipo: AccionFila['tipo'], id: string): void {
    this.menuFila = null;
    this.accion.emit({ tipo, id });
  }

  textoVacio(): string {
    if (this.pestana === 'completados') return 'tablaEntregas.vacio.completados';
    if (this.pestana === 'cancelados') return 'tablaEntregas.vacio.cancelados';
    return 'tablaEntregas.vacio.activos';
  }

  private actualizarVista(): void {
    const count = (t: DeliveryTab) => this.filas.filter((r) => stateTab(r.state) === t).length;
    this.pestanas = [
      { key: 'activos', label: 'tablaEntregas.pestanas.activos', count: count('activos') },
      { key: 'completados', label: 'tablaEntregas.pestanas.completados', count: count('completados') },
      { key: 'cancelados', label: 'tablaEntregas.pestanas.cancelados', count: count('cancelados') },
    ];
    this.visibles = this.filas.filter((r) => stateTab(r.state) === this.pestana).map(toRow);
  }
}

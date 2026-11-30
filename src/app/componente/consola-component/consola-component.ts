import { ChangeDetectionStrategy, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { RutaService } from '../../services/ruta-service';
import { BusquedaService } from '../../services/busqueda-service';
import { LoginService } from '../../services/login-service';
import { UbicacionService } from '../../services/ubicacion-service';
import { SidebarComponent } from '../sidebar-component/sidebar-component';
import { TopbarComponent } from '../topbar-component/topbar-component';
import { PieComponent } from '../pie-component/pie-component';

/**
 * Armazón de la consola (/app): enlace «Saltar al contenido», barra lateral (nav),
 * cabecera (header), la pantalla activa del router dentro de <main> y el pie (footer).
 */
@Component({
  selector: 'app-consola-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterOutlet, SidebarComponent, TopbarComponent, PieComponent, TranslatePipe],
  templateUrl: './consola-component.html',
  styleUrl: './consola-component.css',
})
export class ConsolaComponent implements OnInit, OnDestroy {
  rutaService: RutaService = inject(RutaService);
  busquedaService: BusquedaService = inject(BusquedaService);
  loginService: LoginService = inject(LoginService);
  ubicacionService: UbicacionService = inject(UbicacionService);

  ngOnInit(): void {
    // Al entrar con una sesión nueva no deben quedar la ruta ni la búsqueda del usuario anterior.
    this.rutaService.reset();
    this.busquedaService.setTexto('');
    // El reciclador comparte su ubicación solo mientras tenga recojos «En camino» (24-EP3).
    if (this.loginService.getRole() === 'reciclador') this.ubicacionService.vigilar();
  }

  ngOnDestroy(): void {
    this.ubicacionService.detener();
  }

  /** Lleva el foco al contenido principal (con <base href> un «#contenido» recargaría la app). */
  saltar(event: Event): void {
    event.preventDefault();
    document.getElementById('contenido')?.focus();
  }
}

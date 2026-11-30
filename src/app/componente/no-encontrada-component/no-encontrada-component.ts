import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LoginService } from '../../services/login-service';
import { homeFor } from '../../model/account';
import { LogoComponent } from '../logo-component/logo-component';
import { PieComponent } from '../pie-component/pie-component';
import { SelectorIdiomaComponent } from '../selector-idioma-component/selector-idioma-component';

/** Página 404 propia: explica qué pasó y lleva al inicio (consola con sesión, acceso sin ella). */
@Component({
  selector: 'app-no-encontrada-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterLink, TranslatePipe, LogoComponent, PieComponent, SelectorIdiomaComponent],
  templateUrl: './no-encontrada-component.html',
  styleUrl: './no-encontrada-component.css',
})
export class NoEncontradaComponent {
  loginService: LoginService = inject(LoginService);
  router: Router = inject(Router);

  /** Ruta pedida, para mostrarla al usuario. */
  readonly ruta = this.router.url;

  /** Inicio según la sesión: la pantalla de su rol o el login. */
  inicio(): string[] {
    const rol = this.loginService.getRole();
    return this.loginService.isAuthenticated() && rol ? ['/app', homeFor(rol)] : ['/login'];
  }

  textoInicio(): string {
    return this.loginService.isAuthenticated() ? 'noEncontrada.irConsola' : 'noEncontrada.irLogin';
  }
}

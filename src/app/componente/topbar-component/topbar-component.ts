import { ChangeDetectionStrategy, Component, ElementRef, inject, NgZone, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { HEADERS, Role, Tab } from '../../model/account';
import { Delivery } from '../../model/delivery';
import { Notificacion } from '../../model/notificacion';
import { LoginService } from '../../services/login-service';
import { NotificacionService } from '../../services/notificacion-service';
import { SolicitudService } from '../../services/solicitud-service';
import { PublicacionService } from '../../services/publicacion-service';
import { PuntoReciclajeService } from '../../services/punto-reciclaje-service';
import { PerfilService } from '../../services/perfil-service';
import { BusquedaService } from '../../services/busqueda-service';
import { IdiomaService } from '../../services/idioma-service';
import { stateTab } from '../../core/mappers';
import { errorMessage } from '../../core/http-error';
import { NotificacionesComponent } from '../notificaciones-component/notificaciones-component';
import { SelectorIdiomaComponent } from '../selector-idioma-component/selector-idioma-component';

/** Cabecera de la consola: título de la pantalla, buscador, idioma, notificaciones y estado del rol. */
@Component({
  selector: 'app-topbar-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [NotificacionesComponent, SelectorIdiomaComponent, TranslatePipe],
  templateUrl: './topbar-component.html',
  styleUrl: './topbar-component.css',
})
export class TopbarComponent implements OnInit, OnDestroy {
  router: Router = inject(Router);
  route: ActivatedRoute = inject(ActivatedRoute);
  loginService: LoginService = inject(LoginService);
  notificacionService: NotificacionService = inject(NotificacionService);
  solicitudService: SolicitudService = inject(SolicitudService);
  publicacionService: PublicacionService = inject(PublicacionService);
  puntoService: PuntoReciclajeService = inject(PuntoReciclajeService);
  perfilService: PerfilService = inject(PerfilService);
  busquedaService: BusquedaService = inject(BusquedaService);
  idiomaService: IdiomaService = inject(IdiomaService);
  translate: TranslateService = inject(TranslateService);

  tab: Tab = 'mapa';
  rol: Role = 'reciclador';
  busqueda = '';
  notificaciones: Notificacion[] = [];
  notifAbierto = false;
  private zone: NgZone = inject(NgZone);
  private sondeo: ReturnType<typeof setInterval> | null = null;
  /** Notificaciones sin leer (GET /notifications/unread-count), para la insignia. */
  noLeidas = 0;
  @ViewChild('campana') campana: ElementRef<HTMLButtonElement>;
  error = '';
  private anuncios = 0;
  private puntos = 0;
  private entregas: Delivery[] = [];
  private verificado = false;
  private suscripciones: Subscription[] = [];

  ngOnInit(): void {
    this.rol = this.loginService.getRole() ?? 'reciclador';
    this.busqueda = this.busquedaService.texto;
    this.leerTab();
    this.suscripciones.push(
      this.router.events.subscribe((e) => { if (e instanceof NavigationEnd) this.leerTab(); }),
      this.busquedaService.getTextoCambio().subscribe((t) => (this.busqueda = t)),
      this.notificacionService.getListaCambio().subscribe((n) => (this.notificaciones = n)),
      this.notificacionService.getNoLeidasCambio().subscribe((n) => (this.noLeidas = n)),
      this.publicacionService.getAnunciosCambio().subscribe((a) => (this.anuncios = a.length)),
      this.puntoService.getListaCambio().subscribe((p) => (this.puntos = p.length)),
      this.perfilService.getPerfilCambio().subscribe((p) => (this.verificado = !!p.verificado)),
      // La fecha y el título de cada notificación se arman con el idioma activo.
      this.idiomaService.getIdiomaCambio().subscribe(() => this.notificacionService.actualizarLista()),
    );
    if (this.esGenerador()) {
      this.suscripciones.push(this.publicacionService.getListaCambio().subscribe((d) => (this.entregas = d)));
      this.publicacionService.actualizarLista();
    } else {
      this.suscripciones.push(this.solicitudService.getListaCambio().subscribe((d) => (this.entregas = d)));
      this.solicitudService.actualizarLista();
    }
    this.notificacionService.actualizarLista();
    // Insignia: al entrar y luego cada minuto. El intervalo corre fuera de la zona de Angular para
    // no revisar la vista en cada tick; solo vuelve a la zona cuando hay que pedir el conteo.
    this.notificacionService.actualizarNoLeidas();
    this.zone.runOutsideAngular(() => {
      this.sondeo = setInterval(() => this.zone.run(() => this.notificacionService.actualizarNoLeidas()), 60000);
    });
    this.perfilService.actualizarPerfil();
    if (this.route.snapshot.queryParamMap.get('notif') === '1') this.notifAbierto = true;
  }

  ngOnDestroy(): void {
    if (this.sondeo) clearInterval(this.sondeo);
    this.suscripciones.forEach((s) => s.unsubscribe());
  }

  /** Al cambiar de pantalla se fija la pestaña y se cierra el panel de notificaciones. */
  private leerTab(): void {
    // La pestaña está en `data.tab` de la ruta más profunda del estado actual del router.
    let ruta = this.router.routerState.snapshot.root;
    while (ruta.firstChild) ruta = ruta.firstChild;
    const tab = ruta.data['tab'] as Tab | undefined;
    if (tab) this.tab = tab;
    this.notifAbierto = false;
  }

  esGenerador(): boolean {
    return this.rol === 'generador';
  }

  private contar(estado: 'activos' | 'completados'): number {
    return this.entregas.filter((r) => stateTab(r.state) === estado).length;
  }

  /** Clave del título de la pantalla. */
  titulo(): string {
    return HEADERS[this.tab][0];
  }

  meta(): string {
    switch (this.tab) {
      case 'mapa':
        return this.translate.instant('topbar.metaMapa', { anuncios: this.anuncios, puntos: this.puntos });
      case 'recojos':
      case 'publicaciones':
        return this.translate.instant('topbar.metaEntregas', { activos: this.contar('activos'), completados: this.contar('completados') });
      case 'perfil':
        return this.translate.instant('topbar.metaPerfil.' + (this.esGenerador() ? 'generador' : 'reciclador') + (this.verificado ? 'Verificado' : 'SinVerificar'));
      case 'chats':
        return this.translate.instant('topbar.metaChats', { n: this.entregas.filter((r) => !!r.requestId && !!r.thread).length });
      default:
        return this.translate.instant(HEADERS[this.tab][1]);
    }
  }

  estado(): string {
    return this.translate.instant(this.esGenerador() ? 'topbar.estadoGenerador' : 'topbar.estadoReciclador', { n: this.contar('activos') });
  }

  sinLeer(): number {
    return this.noLeidas;
  }

  /** Cierra el panel (Escape o ×) y devuelve el foco a la campana. */
  cerrarNotificaciones(): void {
    this.notifAbierto = false;
    this.campana?.nativeElement.focus();
  }

  buscar(event: Event): void {
    this.busquedaService.setTexto((event.target as HTMLInputElement).value);
  }

  marcar(id: string): void {
    const n = this.notificaciones.find((x) => x.id === id);
    if (!n || n.read) return;
    this.notificacionService.read(n.apiId).subscribe({
      next: () => {
        this.notificaciones = this.notificaciones.map((x) => (x.id === id ? { ...x, read: true } : x));
        this.notificacionService.actualizarNoLeidas();
      },
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  marcarTodas(): void {
    this.notificacionService.readAll().subscribe({
      next: () => {
        this.notificaciones = this.notificaciones.map((x) => ({ ...x, read: true }));
        this.noLeidas = 0;
      },
      error: (e) => (this.error = errorMessage(e)),
    });
  }
}

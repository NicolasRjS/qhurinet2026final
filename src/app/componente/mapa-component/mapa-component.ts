import { ChangeDetectionStrategy, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, forkJoin, map, of, Subscription, switchMap } from 'rxjs';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { AdView, AnuncioMapa, ChipFiltro, ParadaRuta, ROUTE_ORIGIN, RouteLocation, RutaGuardadaVista } from '../../model/ad';
import { RutaDTO, RutaResumenDTO } from '../../model/ruta';
import { POINT_TYPE_KEYS, POINT_TYPES, PointTypeKey, PuntoMapa, RecyclingPoint } from '../../model/point';
import { MAP_MATERIALS, MATERIALS } from '../../model/material';
import { Delivery } from '../../model/delivery';
import { PublicacionDTO } from '../../model/publicacion';
import { MiSolicitudDTO } from '../../model/solicitud';
import { PuntoReciclajeDTO } from '../../model/punto-reciclaje';
import { PublicacionService } from '../../services/publicacion-service';
import { SolicitudService } from '../../services/solicitud-service';
import { PuntoReciclajeService } from '../../services/punto-reciclaje-service';
import { NotificacionService } from '../../services/notificacion-service';
import { BusquedaService } from '../../services/busqueda-service';
import { enLima, ORIGEN_RUTA, OrigenRuta, PUNTOS_MAX_OPTIMIZAR, PUNTOS_MIN_OPTIMIZAR, RutaService } from '../../services/ruta-service';
import { UbicacionService } from '../../services/ubicacion-service';
import { IdiomaService } from '../../services/idioma-service';
import { ACTIVE_STATES, toAd, toLocation, toPickup, toPoint } from '../../core/mappers';
import { locOf, routeStats, RouteStats, validStops } from '../../core/ruta';
import { canScan } from '../../core/entregas';
import { normalizeSearch } from '../../core/utilidades';
import { errorMessage } from '../../core/http-error';
import { distancia, numero } from '../../core/formato';
import { IconoComponent } from '../icono-component/icono-component';
import { MapaListaComponent } from '../mapa-lista-component/mapa-lista-component';
import { RutaActivaComponent } from '../ruta-activa-component/ruta-activa-component';
import { PuntoDetalleComponent } from '../punto-detalle-component/punto-detalle-component';
import { RutasGuardadasComponent } from '../rutas-guardadas-component/rutas-guardadas-component';
import { GuardarRutaDialogComponent } from '../guardar-ruta-dialog-component/guardar-ruta-dialog-component';
import { EscanerDialogComponent } from '../escaner-dialog-component/escaner-dialog-component';
import { ValorarDialogComponent } from '../valorar-dialog-component/valorar-dialog-component';

/**
 * Pantalla Mapa del reciclador: lista (anuncios/puntos) con filtros, pines, ruta activa,
 * leyenda, rutas guardadas y detalle de punto. La ruta se calcula en el navegador.
 */
@Component({
  selector: 'app-mapa-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    IconoComponent, MapaListaComponent, RutaActivaComponent, PuntoDetalleComponent,
    RutasGuardadasComponent, GuardarRutaDialogComponent, EscanerDialogComponent, ValorarDialogComponent, TranslatePipe,
  ],
  templateUrl: './mapa-component.html',
  styleUrl: './mapa-component.css',
})
export class MapaComponent implements OnInit, OnDestroy {
  publicacionService: PublicacionService = inject(PublicacionService);
  solicitudService: SolicitudService = inject(SolicitudService);
  puntoService: PuntoReciclajeService = inject(PuntoReciclajeService);
  notificacionService: NotificacionService = inject(NotificacionService);
  busquedaService: BusquedaService = inject(BusquedaService);
  rutaService: RutaService = inject(RutaService);
  ubicacionService: UbicacionService = inject(UbicacionService);
  idiomaService: IdiomaService = inject(IdiomaService);
  translate: TranslateService = inject(TranslateService);
  router: Router = inject(Router);
  route: ActivatedRoute = inject(ActivatedRoute);

  // ---- Datos del servidor
  ads: AdView[] = [];
  points: RecyclingPoint[] = [];
  pickups: Delivery[] = [];
  error = '';

  // ---- Filtros
  mapView: 'anuncios' | 'puntos' = 'anuncios';
  search = '';
  mapMaterial = '';
  pointType = '';
  hiddenTypes: string[] = [];
  selectedPoint: string | null = null;
  /** Filtros activos: cerca (≤ 5 km), pesado (+20 kg) y hoy. */
  filters: Record<string, boolean> = {};

  // ---- Ruta
  optimized = false;
  /** Esperando la ubicación del navegador y la respuesta de OSRM (evita pedirlo dos veces). */
  optimizando = false;
  loadedRoute: number | null = null;
  routeNotice = '';
  savedPanel = false;
  guardarAbierto = false;

  // ---- Diálogos
  entregaEscaner: Delivery | null = null;
  entregaConfirmada: Delivery | null = null;

  // ---- Vista (se recalcula en refrescar())
  claimed: Record<string, boolean> = {};
  locations: RouteLocation[] = [];
  allAds: AnuncioMapa[] = [];
  anuncios: AnuncioMapa[] = [];
  allPoints: PuntoMapa[] = [];
  puntos: PuntoMapa[] = [];
  adPins: AnuncioMapa[] = [];
  pointPins: PuntoMapa[] = [];
  vistas: ChipFiltro[] = [];
  filtroChips: ChipFiltro[] = [];
  tipoChips: ChipFiltro[] = [];
  leyenda: { type: PointTypeKey; label: string; active: boolean }[] = [];
  puntoDetalle: PuntoMapa | null = null;
  stats: RouteStats = routeStats([], []);
  paradas: ParadaRuta[] = [];
  routeTrace = '';
  rutasGuardadas: RutaGuardadaVista[] = [];
  rutasCargando = false;
  rutasError = '';
  /** Error al pedir el detalle actualizado del punto abierto. */
  puntoError = '';
  nuevosCantidad = 0;
  nuevosDetalle = '';
  private rutasResumen: RutaResumenDTO[] = [];
  resultado = '';
  vacio = false;
  mensajeVacio = '';

  private suscripcion: Subscription;
  private sinParadas = false;
  private readonly t = (clave: string, params?: Record<string, unknown>): string => this.translate.instant(clave, params);

  ngOnInit(): void {
    this.search = this.busquedaService.texto;
    this.suscripcion = this.busquedaService.getTextoCambio().subscribe((texto) => {
      this.search = texto;
      this.selectedPoint = null;
      this.refrescar();
    });
    // Distancias, ventanas y etiquetas se arman con el idioma: al cambiarlo se vuelven a mapear.
    this.suscripcion.add(this.idiomaService.getIdiomaCambio().subscribe(() => this.cargar()));
    this.suscripcion.add(this.rutaService.getListaCambio().subscribe((lista) => {
      this.rutasResumen = lista;
      this.rutasCargando = false;
      this.refrescar();
    }));
    this.suscripcion.add(this.rutaService.getErrorCambio().subscribe((mensaje) => {
      this.rutasCargando = false;
      this.rutasError = mensaje;
    }));
    this.leerEnlace();
    this.refrescar();
    this.cargar();
  }

  ngOnDestroy(): void {
    this.suscripcion?.unsubscribe();
  }

  // =====================================================================
  //  Carga de datos
  // =====================================================================
  cargar(): void {
    forkJoin([
      this.puntoService.list().pipe(catchError(() => of([] as PuntoReciclajeDTO[]))),
      this.publicacionService.list().pipe(catchError(() => of([] as PublicacionDTO[]))),
      this.solicitudService.list().pipe(catchError(() => of([] as MiSolicitudDTO[]))),
    ]).subscribe(([pts, pubs, reqs]) => {
      this.points = pts.map((p) => toPoint(p));
      this.puntoService.setList(this.points);
      this.ads = pubs.map((p) => toAd(p));
      this.pickups = reqs.map(toPickup);
      this.solicitudService.setList(this.pickups);
      // La ruta de trabajo arranca con los anuncios que el reciclador ya reclamó y siguen abiertos.
      if (!this.rutaService.seeded) {
        this.rutaService.stops = this.pickups
          .filter((p) => ACTIVE_STATES.includes(p.state) && p.publicationId)
          .map((p) => 'a' + p.publicationId);
        this.rutaService.seeded = true;
      }
      if (this.sinParadas) {
        this.rutaService.stops = [];
        this.sinParadas = false;
      }
      this.agregarReclamados(() => {
        // Una parada solo cuenta si su anuncio o punto existe en el mapa.
        this.calcularUbicaciones();
        this.rutaService.stops = validStops(this.locations, this.rutaService.stops);
        this.refrescar();
      });
    });
  }

  /** Recarga recojos y anuncios (después de reclamar o de confirmar una entrega). */
  private recargar(): void {
    forkJoin([this.solicitudService.list(), this.publicacionService.list()]).subscribe({
      next: ([reqs, pubs]) => {
        this.pickups = reqs.map(toPickup);
        this.solicitudService.setList(this.pickups);
        this.ads = pubs.map((p) => toAd(p));
        this.agregarReclamados(() => this.refrescar());
      },
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  /**
   * El listado del mapa solo trae anuncios disponibles. Los que este reciclador ya reclamó se
   * piden por id para que sigan visibles («Reclamado») y como paradas de la ruta.
   */
  private agregarReclamados(listo: () => void): void {
    const tengo = new Set(this.ads.map((a) => a.id));
    const faltan = this.pickups.filter((p) => p.publicationId && !tengo.has('a' + p.publicationId) && p.state !== 'Cancelado');
    if (!faltan.length) {
      this.publicacionService.setAnuncios(this.ads);
      listo();
      return;
    }
    forkJoin(faltan.map((p) => this.publicacionService.listId(p.publicationId!).pipe(
      map((d) => toAd(d) as AdView | null),
      catchError(() => of(null)),
    ))).subscribe((lista) => {
      this.ads = [...this.ads, ...lista.filter((a): a is AdView => !!a)];
      this.publicacionService.setAnuncios(this.ads);
      listo();
    });
  }

  /** Deep links del mapa: ?view=puntos&q=...&material=pet&type=acopio&hidden=...&near=1&stops=none&panel=rutas */
  private leerEnlace(): void {
    const q = this.route.snapshot.queryParamMap;
    const view = q.get('view');
    if (view === 'puntos' || view === 'anuncios') this.mapView = view;
    const texto = q.get('q');
    if (texto != null) this.busquedaService.setTexto(texto);
    const material = q.get('material');
    if (material && MAP_MATERIALS.includes(material)) this.mapMaterial = material;
    const type = q.get('type');
    if (type && (POINT_TYPE_KEYS as string[]).includes(type)) this.pointType = type;
    const hidden = q.get('hidden');
    if (hidden != null) this.hiddenTypes = hidden.split(',').filter((t) => (POINT_TYPE_KEYS as string[]).includes(t));
    if (q.get('near') === '1') this.filters['cerca'] = true;
    if (q.get('heavy') === '1') this.filters['pesado'] = true;
    if (q.get('today') === '1') this.filters['hoy'] = true;
    if (q.get('stops') === 'none') this.sinParadas = true;
    if (q.get('panel') === 'rutas') this.openSaved();
  }

  // =====================================================================
  //  Vista derivada
  // =====================================================================
  private calcularUbicaciones(): void {
    const porPublicacion = new Map(this.pickups.filter((p) => p.publicationId).map((p) => ['a' + p.publicationId, p.id] as [string, string]));
    this.locations = [
      ...this.ads.map((a) => toLocation(a, porPublicacion.get(a.id) ?? null)),
      ...this.points.map((p) => ({ id: p.id, name: p.name, detail: this.t(POINT_TYPES[p.type].label) + ' · ' + p.district, x: p.x, y: p.y, kg: 0 })),
    ];
  }

  private aceptaMaterial(mats: string[]): boolean {
    const material = this.mapMaterial;
    return !material || mats.includes(material) || (material === 'plastico' && mats.includes('pet'));
  }

  /** Recalcula todo lo que muestra la plantilla a partir de los datos y filtros actuales. */
  refrescar(): void {
    const stops = this.rutaService.stops;
    this.claimed = {};
    for (const p of this.pickups) {
      if (p.publicationId && p.state !== 'Cancelado') this.claimed['a' + p.publicationId] = true;
    }
    this.calcularUbicaciones();
    const query = normalizeSearch(this.search);
    const f = this.filters;
    const esPuntos = this.mapView === 'puntos';

    // Anuncios
    const destacado = this.ads.find((a) => !this.claimed[a.id])?.id;
    this.allAds = this.ads.map((a) => {
      const claimed = !!this.claimed[a.id];
      const mat = MATERIALS[a.mat];
      return {
        ...a,
        stopNumber: stops.indexOf(a.id) + 1,
        pinLabel: this.t('mapa.pinAnuncio', { kg: a.kg, material: a.material, lugar: a.place }),
        color: mat.color,
        iconFg: mat.fg,
        claimed,
        featured: a.id === destacado,
        btnLabel: this.t(claimed ? 'mapa.reclamado' : 'mapa.reclamar'),
      };
    });
    this.anuncios = this.allAds.filter((a) =>
      normalizeSearch(a.place + ' ' + a.material).includes(query) &&
      this.aceptaMaterial([a.mat]) &&
      (!f['cerca'] || a.distKm <= 5) &&
      (!f['pesado'] || a.kgNum > 20) &&
      (!f['hoy'] || a.today));

    // Puntos
    this.allPoints = this.points.map((p) => {
      const inRoute = stops.includes(p.id);
      return {
        ...p,
        typeLabel: this.t(POINT_TYPES[p.type].label),
        pinLabel: this.t('mapa.pinPunto', { tipo: this.t(POINT_TYPES[p.type].label), nombre: p.name }),
        distanceLabel: distancia(p.distance).toUpperCase(),
        ratingLabel: numero(p.rating, 1, 1),
        tags: p.materials.map((k) => this.t(MATERIALS[k].label)),
        inRoute,
        selected: this.selectedPoint === p.id,
        stopNumber: stops.indexOf(p.id) + 1,
        routeLabel: this.t(inRoute ? 'puntoDetalle.agregado' : 'puntoDetalle.agregar'),
        routeHint: this.t(inRoute ? 'puntoDetalle.pistaAgregado' : 'puntoDetalle.pistaAgregar'),
      };
    });
    const visibles = this.allPoints.filter((p) => !this.hiddenTypes.includes(p.type));
    this.puntos = visibles.filter((p) =>
      normalizeSearch(p.name + ' ' + p.address + ' ' + p.district).includes(query) &&
      this.aceptaMaterial(p.materials) &&
      (!this.pointType || p.type === this.pointType) &&
      (!f['cerca'] || p.distance <= 5));

    this.adPins = esPuntos ? this.allAds : this.anuncios;
    this.pointPins = esPuntos ? this.puntos : visibles;
    this.puntoDetalle = this.allPoints.find((p) => p.id === this.selectedPoint) ?? null;
    this.resultado = esPuntos ? this.t('mapa.resultadoPuntos', { n: this.puntos.length }) : this.t('mapa.resultadoAnuncios', { n: this.anuncios.length });
    this.vacio = esPuntos ? !this.puntos.length : !this.anuncios.length;
    this.mensajeVacio = this.t(esPuntos ? 'mapa.vacioPuntos' : 'mapa.vacioAnuncios');

    // Chips
    this.vistas = [
      { label: this.t('mapa.vistas.anuncios'), key: 'anuncios', active: !esPuntos, kind: 'view' },
      { label: this.t('mapa.vistas.puntos'), key: 'puntos', active: esPuntos, kind: 'view' },
    ];
    const claves = esPuntos ? ['cerca'] : ['cerca', 'pesado', 'hoy'];
    this.filtroChips = [
      ...claves.map((k): ChipFiltro => ({ label: this.t('mapa.filtros.' + k), key: k, active: !!f[k], kind: 'filter' })),
      ...MAP_MATERIALS.map((k): ChipFiltro => ({ label: this.t(MATERIALS[k].label), key: k, active: this.mapMaterial === k, kind: 'material' })),
    ];
    this.tipoChips = ['', ...POINT_TYPE_KEYS].map((t): ChipFiltro => ({
      label: this.t(t ? POINT_TYPES[t as PointTypeKey].label : 'mapa.todos'), key: t, active: this.pointType === t, kind: 'type',
    }));
    this.leyenda = POINT_TYPE_KEYS.map((t) => ({ type: t, label: this.t(POINT_TYPES[t].label), active: !this.hiddenTypes.includes(t) }));

    // Ruta
    this.stats = routeStats(this.locations, stops);
    // Recién optimizada con OSRM (solo puntos): se muestran y se guardan sus km y minutos por calles.
    const osrm = this.rutaService.osrmVigente();
    if (osrm) {
      this.stats = { ...this.stats, distance: osrm.distanciaKm, distanceLabel: distancia(osrm.distanciaKm), minutes: osrm.minutos };
    }
    this.paradas = this.stats.stops.map((p, i) => ({ ...p, number: i + 1 }));
    this.routeTrace = [ROUTE_ORIGIN, ...this.stats.stops].map((p) => p.x + ',' + p.y).join(' ');
    this.rutasGuardadas = this.rutasResumen.map((r) => ({
      id: r.id, name: r.nombre, description: r.descripcion ?? '', count: Number(r.totalParadas ?? 0),
      distance: distancia(Number(r.distanciaTotalKm ?? 0)), minutes: Number(r.tiempoEstimadoMin ?? 0),
    }));

    // Anuncios nuevos: publicados en los últimos 30 min y sin reclamar.
    const ahora = Date.now();
    const limite = ahora - 30 * 60000;
    const nuevos = this.allAds.filter((a) => !a.claimed && a.publicadoEn >= limite && a.publicadoEn <= ahora);
    this.nuevosCantidad = nuevos.length;
    this.nuevosDetalle = [...new Set(nuevos.map((a) => a.material))].slice(0, 3).join(' · ');
  }

  routeKg(): string {
    return this.stats.kg;
  }
  routeMeta(): string {
    return this.t('mapa.paradas', { n: this.stats.stops.length });
  }
  /** «3 paradas · 2.1 km · 12 min» para el diálogo de guardar. */
  resumenRuta(): string {
    return this.t('mapa.resumenRuta', { paradas: this.routeMeta(), distancia: this.stats.distanceLabel, minutos: this.stats.minutes });
  }
  routeCanScan(): boolean {
    return this.stats.stops.some((p) => p.pickup);
  }

  // =====================================================================
  //  Filtros
  // =====================================================================
  onChip(chip: ChipFiltro): void {
    if (chip.kind === 'view') {
      this.mapView = chip.key as 'anuncios' | 'puntos';
      this.selectedPoint = null;
    } else if (chip.kind === 'filter') {
      this.filters = { ...this.filters, [chip.key]: !this.filters[chip.key] };
    } else if (chip.kind === 'material') {
      this.mapMaterial = this.mapMaterial === chip.key ? '' : chip.key;
    } else {
      this.pointType = this.pointType === chip.key ? '' : chip.key;
    }
    this.refrescar();
  }

  toggleLegend(type: string): void {
    this.hiddenTypes = this.hiddenTypes.includes(type) ? this.hiddenTypes.filter((t) => t !== type) : [...this.hiddenTypes, type];
    this.selectedPoint = null;
    this.refrescar();
  }

  clearMapFilters(): void {
    this.mapMaterial = '';
    this.pointType = '';
    this.hiddenTypes = [];
    this.filters = {};
    this.selectedPoint = null;
    this.busquedaService.setTexto('');
    this.refrescar();
  }

  /** Abre el detalle del punto y pide sus datos actualizados (GET /recycling-points/{id}). */
  openPoint(id: string): void {
    this.selectedPoint = id;
    this.puntoError = '';
    this.refrescar();
    this.puntoService.listId(Number(id.slice(1))).subscribe({
      next: (dto) => {
        if (!dto) return;
        const actualizado = toPoint(dto);
        this.points = this.points.map((p) => (p.id === actualizado.id ? actualizado : p));
        this.puntoService.setList(this.points);
        this.refrescar();
      },
      error: (e) => (this.puntoError = errorMessage(e)),
    });
  }

  closePoint(): void {
    const id = this.selectedPoint;
    this.selectedPoint = null;
    this.refrescar();
    // El foco vuelve a la tarjeta (o al pin) desde donde se abrió el detalle.
    if (id) this.enfocar('[data-point-card="' + id + '"], [data-point-pin="' + id + '"]');
  }

  /** Cierra el panel de rutas guardadas y devuelve el foco al botón que lo abrió. */
  cerrarRutas(): void {
    this.savedPanel = false;
    this.enfocar('[data-abrir-rutas]');
  }

  private enfocar(selector: string): void {
    setTimeout(() => (document.querySelector(selector) as HTMLElement | null)?.focus());
  }

  // =====================================================================
  //  Anuncios y ruta
  // =====================================================================
  /** Reclama un anuncio (POST /collection-requests): crea el recojo y lo agrega a la ruta. */
  claim(id: string): void {
    if (this.claimed[id]) return;
    const ad = this.ads.find((a) => a.id === id);
    if (!ad) return;
    this.error = '';
    this.solicitudService.insert(ad.publicationId).subscribe({
      next: () => {
        this.rutaService.stops = validStops(this.locations, [...this.rutaService.stops, id]);
        this.optimized = false;
        this.recargar();
      },
      error: (e) => (this.error = errorMessage(e)),
    });
  }

  addToRoute(id: string): void {
    this.rutaService.stops = validStops(this.locations, [...this.rutaService.stops, id]);
    this.optimized = false;
    this.loadedRoute = null;
    this.refrescar();
  }

  removeStop(id: string): void {
    this.rutaService.removeStop(id);
    this.optimized = false;
    this.loadedRoute = null;
    this.refrescar();
  }

  openStop(id: string): void {
    if (id.startsWith('p')) {
      this.openPoint(id);
      return;
    }
    const loc = locOf(this.locations, id);
    this.mapView = 'anuncios';
    this.mapMaterial = '';
    this.filters = {};
    this.busquedaService.setTexto(loc ? loc.name : '');
  }

  showAd(id: string): void {
    const ad = this.ads.find((a) => a.id === id);
    this.mapView = 'anuncios';
    this.mapMaterial = '';
    this.filters = {};
    this.busquedaService.setTexto(ad ? ad.place.split(' · ')[0] : '');
  }

  /**
   * Ordena los puntos de reciclaje con OSRM (POST /routes/optimize). El back no optimiza anuncios:
   * esas paradas se mantienen al final, en su orden. El origen es la ubicación del reciclador si da
   * permiso y está en Lima; si no, el centro de Lima.
   */
  optimizeRoute(): void {
    if (this.optimizando) return;
    const paradas = this.rutaService.stops;
    if (!paradas.length) {
      this.routeNotice = this.t('mapa.avisos.sinParadas');
      this.refrescar();
      return;
    }
    const puntos = paradas.filter((s) => s.startsWith('p')).map((s) => Number(s.slice(1)));
    const anuncios = paradas.filter((s) => !s.startsWith('p'));
    if (!puntos.length) {
      this.optimized = true;
      this.routeNotice = this.t('mapa.avisos.soloAnuncios');
      this.refrescar();
      return;
    }
    // El back ordena de 2 a 10 puntos: fuera de ese rango se avisa sin llamarlo.
    if (puntos.length < PUNTOS_MIN_OPTIMIZAR) {
      this.routeNotice = this.t('mapa.avisos.unSoloPunto');
      this.refrescar();
      return;
    }
    if (puntos.length > PUNTOS_MAX_OPTIMIZAR) {
      this.routeNotice = this.t('mapa.avisos.demasiadosPuntos', { max: PUNTOS_MAX_OPTIMIZAR });
      this.refrescar();
      return;
    }
    this.optimizando = true;
    this.routeNotice = this.t('mapa.avisos.calculando');
    this.refrescar();
    this.ubicacionService
      .posicionActual()
      .pipe(
        switchMap((pos) => {
          const propia = !!pos && enLima(pos.latitud, pos.longitud);
          const origen: OrigenRuta = propia ? { latitudOrigen: pos!.latitud, longitudOrigen: pos!.longitud } : ORIGEN_RUTA;
          return this.rutaService.optimizar(puntos, origen).pipe(map((r) => ({ r, propia })));
        }),
      )
      .subscribe({
        next: ({ r, propia }) => {
          const orden = [...r.paradas].sort((a, b) => a.orden - b.orden).map((p) => 'p' + p.puntoReciclajeId);
          this.rutaService.stops = [...orden, ...anuncios];
          // Los km y minutos de OSRM solo cubren los puntos: con anuncios se mantiene el cálculo local.
          this.rutaService.osrm = anuncios.length
            ? null
            : { stops: [...orden], distanciaKm: Number(r.distanciaTotalKm), minutos: Number(r.tiempoEstimadoMin) };
          this.optimized = true;
          this.optimizando = false;
          this.routeNotice = this.t('mapa.avisos.optimizada', { distancia: distancia(r.distanciaTotalKm), minutos: r.tiempoEstimadoMin })
            + ' ' + this.t(propia ? 'mapa.avisos.desdeUbicacion' : 'mapa.avisos.desdeCentro')
            + (anuncios.length ? ' ' + this.t('mapa.avisos.anunciosAlFinal') : '');
          this.refrescar();
        },
        error: (err) => {
          this.optimizando = false;
          // 400/404: el back explica el problema (por ejemplo, un punto que ya no existe). 5xx: OSRM no responde.
          this.routeNotice = err?.status === 400 || err?.status === 404 ? errorMessage(err) : this.t('mapa.avisos.noOptimizada');
          this.refrescar();
        },
      });
  }

  /** Ids de los puntos de reciclaje de la ruta activa, en orden (lo único que guarda el back). */
  puntosDeRuta(): number[] {
    return this.rutaService.stops.filter((s) => s.startsWith('p')).map((s) => Number(s.slice(1)));
  }
  /** true si la ruta tiene anuncios: esos no se guardan (el back solo guarda puntos). */
  hayAnunciosEnRuta(): boolean {
    return this.rutaService.stops.some((s) => !s.startsWith('p'));
  }

  /** La ruta ya se guardó en el back (POST /routes desde el diálogo). */
  onRutaGuardada(ruta: RutaDTO): void {
    this.guardarAbierto = false;
    this.loadedRoute = ruta.id;
    this.routeNotice = this.t('mapa.avisos.guardada', { nombre: ruta.nombre });
    if (this.savedPanel) this.rutaService.actualizarLista();
    this.refrescar();
  }

  /** Abre el panel y pide las rutas guardadas (GET /routes). */
  openSaved(): void {
    this.savedPanel = true;
    this.selectedPoint = null;
    this.rutasCargando = true;
    this.rutasError = '';
    this.rutaService.actualizarLista();
    this.refrescar();
  }

  /** Reutiliza una ruta guardada (GET /routes/{id}): sus puntos pasan a ser la ruta activa. */
  loadSavedRoute(r: RutaGuardadaVista): void {
    this.rutasError = '';
    this.rutaService.listId(r.id).subscribe({
      next: (ruta) => {
        const pedidas = [...ruta.paradas].sort((a, b) => a.orden - b.orden).map((p) => 'p' + p.puntoReciclajeId);
        const disponibles = validStops(this.locations, pedidas);
        this.rutaService.stops = disponibles;
        this.loadedRoute = ruta.id;
        this.optimized = false;
        this.savedPanel = false;
        this.selectedPoint = null;
        this.mapMaterial = '';
        this.pointType = '';
        this.hiddenTypes = [];
        this.filters = {};
        this.routeNotice = disponibles.length < pedidas.length
          ? this.t('mapa.avisos.cargadaIncompleta', { nombre: ruta.nombre, n: pedidas.length - disponibles.length })
          : this.t('mapa.avisos.cargada', { nombre: ruta.nombre });
        this.busquedaService.setTexto('');
        this.refrescar();
      },
      error: (e) => (this.rutasError = errorMessage(e)),
    });
  }

  /** Elimina una ruta guardada (DELETE /routes/{id}); el panel pide confirmación antes. */
  removeSavedRoute(r: RutaGuardadaVista): void {
    this.rutasError = '';
    this.rutaService.delete(r.id).subscribe({
      next: () => {
        if (this.loadedRoute === r.id) this.loadedRoute = null;
        this.routeNotice = this.t('mapa.avisos.eliminada', { nombre: r.name });
        this.rutaService.actualizarLista();
      },
      error: (e) => (this.rutasError = errorMessage(e)),
    });
  }

  /** Recojo de la primera parada que ya es una recolección. */
  private primerRecojo(): Delivery | undefined {
    const stop = this.stats.stops.find((p) => p.pickup);
    return this.pickups.find((x) => x.id === stop?.pickup);
  }

  routeChat(): void {
    const row = this.primerRecojo();
    if (row?.thread) this.router.navigate(['/app', 'chats'], { queryParams: { thread: row.thread } });
  }

  goChats(): void {
    this.router.navigate(['/app', 'chats']);
  }

  openScanner(): void {
    const row = this.primerRecojo();
    if (row && canScan(row)) this.entregaEscaner = row;
  }

  onConfirmado(row: Delivery): void {
    this.entregaEscaner = null;
    this.rutaService.removeStop('a' + row.publicationId);
    this.entregaConfirmada = row;
    this.recargar();
    this.notificacionService.actualizarLista();
  }
}

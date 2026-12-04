import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { FakeApi } from '../../testing/fake-api';
import { login, routeWith, testProviders } from '../../testing/test-config';
import { ORIGEN_RUTA, RutaService } from '../../services/ruta-service';
import { BusquedaService } from '../../services/busqueda-service';
import { EscanerDialogComponent } from '../escaner-dialog-component/escaner-dialog-component';
import { GuardarRutaDialogComponent } from '../guardar-ruta-dialog-component/guardar-ruta-dialog-component';
import { MapaComponent } from './mapa-component';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';

// Mapa del reciclador contra el backend en memoria: reclamar, ruta, filtros, deep links y QR.
describe('MapaComponent', () => {
  let fixture: ComponentFixture<MapaComponent>;
  let c: MapaComponent;
  let api: FakeApi;
  let ruta: RutaService;

  function setup(query: Record<string, string> = {}) {
    localStorage.clear();
    api = new FakeApi();
    TestBed.configureTestingModule({ imports: [MapaComponent], providers: [...testProviders(api), routeWith(query)] });
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    login('rec@qhurinet.pe');
    ruta = TestBed.inject(RutaService);
    fixture = TestBed.createComponent(MapaComponent);
    fixture.detectChanges();
    c = fixture.componentInstance;
  }

  const pickup = (pubId: number) => c.pickups.find((p) => p.publicationId === pubId);

  const abrirGuardar = (): GuardarRutaDialogComponent => {
    c.guardarAbierto = true;
    fixture.detectChanges();
    return fixture.debugElement.query(By.directive(GuardarRutaDialogComponent)).componentInstance as GuardarRutaDialogComponent;
  };

  it('arranca con los anuncios ya reclamados (a1, a2) en la ruta de trabajo', () => {
    setup();
    expect(ruta.stops).toEqual(['a1', 'a2']);
    expect(c.claimed).toEqual({ a1: true, a2: true, a103: true, a104: true });
    expect(c.paradas.map((p) => p.id)).toEqual(['a1', 'a2']);
  });

  it('reclamar un anuncio lo marca, lo agrega a la ruta y crea el recojo «Creada»', () => {
    setup();
    c.claim('a3');
    expect(c.claimed['a3']).toBeTrue();
    expect(ruta.stops).toContain('a3');
    expect(pickup(3)?.state).toBe('Creada');
    expect(pickup(3)?.person).toBe('Generador 3');
  });

  it('el botón Reclamar de la tarjeta llama al servidor', () => {
    setup();
    const card = (fixture.nativeElement as HTMLElement).querySelector('[data-ad-card="a3"] .boton-reclamar') as HTMLButtonElement;
    card.click();
    fixture.detectChanges();
    expect(api.log).toContain('POST /collection-requests');
    expect(card.textContent?.trim()).toBe('Reclamado');
  });

  it('un anuncio que ya no está disponible muestra el error del servidor', () => {
    setup();
    c.claim('a3');
    api.pubs[3].estado = 'reservado';
    c.claim('a4');
    fixture.detectChanges();
    expect(c.error).toContain('ya no está disponible');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('ya no está disponible');
  });

  it('agregar y quitar una parada de punto', () => {
    setup();
    c.addToRoute('p1');
    expect(ruta.stops).toContain('p1');
    c.removeStop('p1');
    expect(ruta.stops).not.toContain('p1');
  });

  /** Simula la geolocalización del navegador: una posición o el usuario negando el permiso. */
  const ubicacion = (pos: { lat: number; lng: number } | null) =>
    spyOn(navigator.geolocation, 'getCurrentPosition').and.callFake((ok, err) => {
      if (pos) ok({ coords: { latitude: pos.lat, longitude: pos.lng } } as GeolocationPosition);
      else err?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError);
    });

  it('optimizar la ruta llama al back (OSRM) y usa su orden para los puntos', () => {
    setup();
    ubicacion(null);
    ruta.stops = ['p1', 'p2', 'a1'];
    c.optimizeRoute();
    expect(api.log).toContain('POST /routes/optimize');
    expect(c.optimized).toBeTrue();
    expect(c.optimizando).toBeFalse();
    expect(c.routeNotice).toContain('OSRM');
    expect(ruta.stops).toEqual(['p2', 'p1', 'a1']); // el back devuelve el orden invertido en la FakeApi
  });

  it('optimizar usa la ubicación del reciclador como origen si está en Lima', () => {
    setup();
    ubicacion({ lat: -12.1, lng: -77.03 });
    const optimizar = spyOn(ruta, 'optimizar').and.callThrough();
    ruta.stops = ['p1', 'p2'];
    c.optimizeRoute();
    expect(optimizar).toHaveBeenCalledWith([1, 2], { latitudOrigen: -12.1, longitudOrigen: -77.03 });
    expect(c.routeNotice).toContain('Desde tu ubicación');
  });

  it('sin permiso de ubicación o fuera de Lima, el origen es el centro de Lima', () => {
    setup();
    ubicacion({ lat: 40.4, lng: -3.7 });
    const optimizar = spyOn(ruta, 'optimizar').and.callThrough();
    ruta.stops = ['p1', 'p2'];
    c.optimizeRoute();
    expect(optimizar).toHaveBeenCalledWith([1, 2], ORIGEN_RUTA);
    expect(c.routeNotice).toContain('centro de Lima');
  });

  it('con solo puntos, el panel y la ruta guardada usan los km y minutos de OSRM', () => {
    setup();
    ubicacion(null);
    ruta.stops = ['p1', 'p2'];
    c.optimizeRoute();
    expect(c.stats.distance).toBe(14.43);
    expect(c.stats.minutes).toBe(26);
    const dialogo = abrirGuardar();
    dialogo.form.setValue({ nombre: 'OSRM', descripcion: '' });
    dialogo.confirmar();
    expect(api.rutas[0].distanciaTotalKm).toBe(14.43);
    expect(api.rutas[0].tiempoEstimadoMin).toBe(26);
    // Si la ruta cambia, ya no vale el cálculo de OSRM: vuelve la estimación local.
    c.addToRoute('a3');
    expect(c.stats.distance).not.toBe(14.43);
  });

  it('con anuncios en la ruta se mantiene la estimación local (OSRM solo ordena puntos)', () => {
    setup();
    ubicacion(null);
    ruta.stops = ['p1', 'p2', 'a1'];
    c.optimizeRoute();
    expect(ruta.osrm).toBeNull();
    expect(c.stats.distance).not.toBe(14.43);
  });

  it('con un solo punto o más de 10 no llama al back y explica el motivo', () => {
    setup();
    ruta.stops = ['p1', 'a1'];
    c.optimizeRoute();
    expect(c.routeNotice).toContain('un solo punto');
    ruta.stops = Array.from({ length: 11 }, (_, i) => 'p' + (i + 1));
    c.optimizeRoute();
    expect(c.routeNotice).toContain('hasta 10 puntos');
    expect(api.log).not.toContain('POST /routes/optimize');
  });

  it('si el back rechaza la ruta muestra su motivo; si OSRM no responde, lo avisa', () => {
    setup();
    ubicacion(null);
    ruta.stops = ['p1', 'p2'];
    const optimizar = spyOn(ruta, 'optimizar').and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 404, error: { code: 'NOT_FOUND', message: 'Punto de reciclaje no encontrado' } })),
    );
    c.optimizeRoute();
    expect(c.routeNotice).toBe('Punto de reciclaje no encontrado');
    optimizar.and.returnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    c.optimizeRoute();
    expect(c.routeNotice).toContain('no responde');
    expect(c.optimizando).toBeFalse();
  });

  it('optimizar sin puntos de reciclaje no llama al back y lo avisa', () => {
    setup();
    ruta.stops = ['a1', 'a2'];
    c.optimizeRoute();
    expect(api.log).not.toContain('POST /routes/optimize');
    expect(c.routeNotice).toContain('anuncios');
  });

  it('filtros del mapa: material y buscador de la cabecera', () => {
    setup();
    c.onChip({ label: 'Vidrio', key: 'vidrio', active: false, kind: 'material' });
    expect(c.anuncios.length).toBeGreaterThan(0);
    expect(c.anuncios.every((a) => a.mat === 'vidrio')).toBeTrue();
    c.onChip({ label: 'Vidrio', key: 'vidrio', active: true, kind: 'material' });
    TestBed.inject(BusquedaService).setTexto('zzz-no-existe');
    expect(c.vacio).toBeTrue();
    c.clearMapFilters();
    expect(c.vacio).toBeFalse();
  });

  it('la leyenda oculta y vuelve a mostrar un tipo de punto', () => {
    setup();
    c.toggleLegend('acopio');
    expect(c.pointPins.length).toBe(0);
    c.toggleLegend('acopio');
    expect(c.pointPins.length).toBe(1);
  });

  it('guardar (POST /routes), listar (GET), reutilizar (GET /{id}) y eliminar (DELETE) una ruta contra el back', () => {
    setup();
    c.addToRoute('p1');
    const dialogo = abrirGuardar();
    dialogo.confirmar();
    expect(dialogo.error).toBe('guardarRuta.errores.nombre');
    dialogo.form.setValue({ nombre: 'Sábado', descripcion: 'Centro' });
    dialogo.confirmar();
    expect(api.log).toContain('POST /routes');
    expect(api.rutas.length).toBe(1);
    expect(api.rutas[0].paradas).toEqual([{ puntoReciclajeId: 1, orden: 1 }]);
    expect(c.guardarAbierto).toBeFalse();
    expect(c.routeNotice).toBe('Ruta guardada: Sábado');

    c.openSaved();
    expect(api.log).toContain('GET /routes');
    expect(c.rutasGuardadas.map((r) => r.name)).toEqual(['Sábado']);
    expect(c.rutasGuardadas[0].count).toBe(1);

    c.removeStop('p1');
    c.loadSavedRoute(c.rutasGuardadas[0]);
    expect(api.log).toContain('GET /routes/' + api.rutas[0].id);
    expect(ruta.stops).toEqual(['p1']);
    expect(c.routeNotice).toBe('Ruta cargada: Sábado');

    c.openSaved();
    const idGuardada = c.rutasGuardadas[0].id;
    c.removeSavedRoute(c.rutasGuardadas[0]);
    expect(api.log).toContain('DELETE /routes/' + idGuardada);
    expect(api.rutas.length).toBe(0);
    expect(c.rutasGuardadas.length).toBe(0);
  });

  it('una ruta solo con anuncios no se guarda: el back solo acepta puntos de reciclaje', () => {
    setup();
    const dialogo = abrirGuardar();
    expect(dialogo.conAnuncios).toBeTrue();
    dialogo.form.setValue({ nombre: 'Solo anuncios', descripcion: '' });
    dialogo.confirmar();
    expect(dialogo.error).toBe('guardarRuta.errores.sinPuntos');
    expect(api.log).not.toContain('POST /routes');
  });

  it('si el back rechaza la ruta, el diálogo muestra el error y se puede reintentar', () => {
    setup();
    c.addToRoute('p1');
    const dialogo = abrirGuardar();
    spyOn(api, 'createRoute').and.callFake(() => throwError(() => new HttpErrorResponse({ status: 500 })));
    dialogo.form.setValue({ nombre: 'Lunes', descripcion: '' });
    dialogo.confirmar();
    expect(dialogo.error).toContain('servidor');
    expect(dialogo.guardando).toBeFalse();
    expect(c.guardarAbierto).toBeTrue();
  });

  it('las rutas guardadas muestran el estado vacío', () => {
    setup();
    c.openSaved();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No tienes rutas guardadas');
  });

  it('abrir un punto pide su detalle actualizado (GET /recycling-points/{id})', () => {
    setup();
    api.points = () => of([{ id: 1, nombre: 'Punto Verde', tipo: 'acopio', direccion: 'Jr. Prueba 1', distrito: 'Lince', latitud: -12.08, longitud: -77.03, horarioAtencion: '9-17 renovado', calificacionPromedio: 4.2, materiales: [] }]);
    c.openPoint('p1');
    expect(api.log).toContain('GET /recycling-points/1');
    expect(c.puntoDetalle?.hours).toBe('9-17 renovado');
  });

  it('«Anuncios nuevos» cuenta los publicados hace menos de 30 min y sin reclamar', () => {
    setup();
    api.pubs[2].fechaPublicacion = new Date().toISOString();
    c.cargar();
    expect(c.nuevosCantidad).toBe(1);
    expect(c.nuevosDetalle).toBe('Vidrio');
  });

  it('el QR de la ruta confirma la entrega y retira la parada', () => {
    setup();
    c.openScanner();
    expect(c.entregaEscaner?.id).toBe('r1');
    fixture.detectChanges();
    const dialogo = fixture.debugElement.query(By.directive(EscanerDialogComponent)).componentInstance as EscanerDialogComponent;
    dialogo.form.setValue({ codigo: 'qh-r1' });
    dialogo.confirmar();
    fixture.detectChanges();
    expect(c.entregaConfirmada?.id).toBe('r1');
    expect(c.pickups.find((p) => p.id === 'r1')?.state).toBe('Completado');
    expect(ruta.stops).not.toContain('a1');
  });

  it('deep link del mapa: view, material y filtro', () => {
    setup({ view: 'puntos', material: 'pet', near: '1' });
    expect(c.mapView).toBe('puntos');
    expect(c.mapMaterial).toBe('pet');
    expect(c.filters['cerca']).toBeTrue();
  });

  it('deep link de ruta vacía', () => {
    setup({ stops: 'none' });
    expect(ruta.stops).toEqual([]);
  });

  it('deep link ignora valores desconocidos', () => {
    setup({ material: 'oro', view: 'galaxia', type: 'nave' });
    expect(c.mapMaterial).toBe('');
    expect(c.mapView).toBe('anuncios');
    expect(c.pointType).toBe('');
  });
});

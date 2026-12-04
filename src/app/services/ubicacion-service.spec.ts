import { TestBed } from '@angular/core/testing';
import { FakeApi } from '../testing/fake-api';
import { login, testProviders } from '../testing/test-config';
import { INTERVALO_UBICACION_MS, UbicacionService } from './ubicacion-service';
import { SolicitudService } from './solicitud-service';

// Ubicación del reciclador en camino (PUT /collection-requests/{id}/location, 24-EP3).
describe('UbicacionService', () => {
  let service: UbicacionService;
  let api: FakeApi;
  let watch: jasmine.Spy;

  beforeEach(() => {
    localStorage.clear();
    api = new FakeApi();
    TestBed.configureTestingModule({ providers: testProviders(api) });
    login('rec@qhurinet.pe');
    service = TestBed.inject(UbicacionService);
    watch = spyOn(navigator.geolocation, 'watchPosition').and.returnValue(7);
    spyOn(navigator.geolocation, 'clearWatch');
  });

  afterEach(() => service.detener());

  it('sin recojos en camino no pide la ubicación', () => {
    service.vigilar();
    TestBed.inject(SolicitudService).actualizarLista();
    expect(watch).not.toHaveBeenCalled();
    expect(service.estado).toBe('inactiva');
  });

  it('con un recojo en camino pide la ubicación y la envía al back, como máximo cada 30 s', () => {
    api.reqs[0].estado = 'en_camino';
    service.vigilar();
    TestBed.inject(SolicitudService).actualizarLista();
    expect(watch).toHaveBeenCalled();
    service.enviar(-12.09, -77.05, 1_000_000);
    service.enviar(-12.091, -77.051, 1_000_000 + 1000);
    expect(api.log.filter((l) => l === 'PUT /collection-requests/1/location').length).toBe(1);
    expect(api.ubicaciones[1]).toEqual({ latitud: -12.09, longitud: -77.05 });
    expect(service.estado).toBe('compartiendo');
    service.enviar(-12.1, -77.06, 1_000_000 + INTERVALO_UBICACION_MS);
    expect(api.log.filter((l) => l === 'PUT /collection-requests/1/location').length).toBe(2);
  });

  it('al completar las entregas deja de compartir', () => {
    api.reqs[0].estado = 'en_camino';
    service.vigilar();
    TestBed.inject(SolicitudService).actualizarLista();
    api.reqs[0].estado = 'ejecutada';
    TestBed.inject(SolicitudService).actualizarLista();
    expect(navigator.geolocation.clearWatch).toHaveBeenCalledWith(7);
    expect(service.estado).toBe('inactiva');
  });

  it('posicionActual lee una vez la posición (redondeada a 6 decimales) o emite null si no hay permiso', () => {
    const leer = spyOn(navigator.geolocation, 'getCurrentPosition').and.callFake((ok) =>
      ok({ coords: { latitude: -12.12345678, longitude: -77.03123456 } } as GeolocationPosition),
    );
    let posicion: { latitud: number; longitud: number } | null | undefined;
    service.posicionActual().subscribe((p) => (posicion = p));
    expect(posicion).toEqual({ latitud: -12.123457, longitud: -77.031235 });
    leer.and.callFake((_ok, err) =>
      err?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError),
    );
    service.posicionActual().subscribe((p) => (posicion = p));
    expect(posicion).toBeNull();
  });
});

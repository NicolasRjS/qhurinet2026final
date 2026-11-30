import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FakeApi } from '../../testing/fake-api';
import { login, testProviders } from '../../testing/test-config';
import { Delivery } from '../../model/delivery';
import { SeguimientoDialogComponent } from './seguimiento-dialog-component';

// Seguimiento del generador (GET /collection-requests/{id}/tracking, 24-EP3).
describe('SeguimientoDialogComponent', () => {
  let fixture: ComponentFixture<SeguimientoDialogComponent>;
  let c: SeguimientoDialogComponent;
  let api: FakeApi;
  const entrega: Delivery = { id: 'g1', thread: 't1', requestId: 1, publicationId: 1, kg: '10 kg', material: 'Cartón', person: 'Marco', window: '', state: 'En camino', stateBg: '', stateFg: '' };
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  function setup(conUbicacion: boolean) {
    localStorage.clear();
    api = new FakeApi();
    if (conUbicacion) api.ubicaciones[1] = { latitud: -12.09, longitud: -77.06 };
    TestBed.configureTestingModule({ imports: [SeguimientoDialogComponent], providers: testProviders(api) });
    login('gen@qhurinet.pe');
    fixture = TestBed.createComponent(SeguimientoDialogComponent);
    c = fixture.componentInstance;
    c.entrega = entrega;
    fixture.detectChanges();
  }

  it('sin ubicación reciente (409) muestra «esperando ubicación», no un error', () => {
    setup(false);
    expect(api.log).toContain('GET /collection-requests/1/tracking');
    expect(c.estado).toBe('sin-ubicacion');
    expect(c.marcador).toBeNull();
    expect(texto()).toContain('Esperando la ubicación del recolector');
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')).toBeNull();
  });

  it('con ubicación dibuja al recolector, la dirección y el tiempo estimado', () => {
    setup(true);
    expect(c.estado).toBe('ok');
    expect(c.marcador).not.toBeNull();
    expect(c.datos?.minutosEstimados).toBe(7);
    expect(texto()).toContain('7 min');
    expect((fixture.nativeElement as HTMLElement).querySelector('.marcador')).not.toBeNull();
  });

  it('vuelve a consultar y toma la nueva posición', () => {
    setup(false);
    api.ubicaciones[1] = { latitud: -12.1, longitud: -77.04 };
    c.consultar(1);
    expect(c.estado).toBe('ok');
    expect(api.log.filter((l) => l.endsWith('/tracking')).length).toBe(2);
  });
});

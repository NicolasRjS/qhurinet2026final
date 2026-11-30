import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FakeApi } from '../../testing/fake-api';
import { login, routeWith, testProviders } from '../../testing/test-config';
import { SoporteComponent } from './soporte-component';

// Contacto de soporte (GET /support/contact, 40-EP6): carga, enlace tel: y error.
describe('SoporteComponent · contacto', () => {
  let fixture: ComponentFixture<SoporteComponent>;
  let api: FakeApi;
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  function setup(configurar: (api: FakeApi) => void = () => undefined) {
    localStorage.clear();
    api = new FakeApi();
    configurar(api);
    TestBed.configureTestingModule({ imports: [SoporteComponent], providers: [...testProviders(api), routeWith()] });
    login('rec@qhurinet.pe');
    fixture = TestBed.createComponent(SoporteComponent);
    fixture.detectChanges();
  }

  it('muestra el teléfono y el horario del back con un enlace tel:', () => {
    setup();
    expect(api.log).toContain('GET /support/contact');
    const enlace = (fixture.nativeElement as HTMLElement).querySelector('a.llamar') as HTMLAnchorElement;
    expect(enlace.getAttribute('href')).toBe('tel:+5117001234');
    expect(enlace.textContent).toContain('+51 1 700 1234');
    expect(texto()).toContain('Lunes a domingo, 24 horas');
  });

  it('si el contacto no está configurado, avisa sin romper la pantalla', () => {
    setup((a) => (a.contacto$ = null));
    expect((fixture.nativeElement as HTMLElement).querySelector('a.llamar')).toBeNull();
    expect(texto()).toContain('No pudimos cargar el teléfono de soporte');
    expect(texto()).toContain('Reportar un caso');
  });
});

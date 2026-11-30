import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { FakeApi } from '../testing/fake-api';
import { login, testProviders } from '../testing/test-config';
import { environment } from '../../environments/environment';
import { ArchivoService } from './archivo-service';

// Archivos protegidos del back (GET /files/{id}): se piden con el token y se muestran como blob:.
describe('ArchivoService', () => {
  let service: ArchivoService;
  let api: FakeApi;
  const RUTA = '/api/v1/files/fotos_perfil--00000000-0000-0000-0000-000000000001.jpg';

  beforeEach(() => {
    localStorage.clear();
    api = new FakeApi();
    TestBed.configureTestingModule({ providers: testProviders(api) });
    login('rec@qhurinet.pe');
    service = TestBed.inject(ArchivoService);
  });

  it('traduce la ruta del back a la URL de la API del environment', () => {
    expect(service.esDelBack(RUTA)).toBeTrue();
    expect(service.urlApi(RUTA)).toBe(environment.apiUrl + '/files/fotos_perfil--00000000-0000-0000-0000-000000000001.jpg');
  });

  it('las URL de datos, externas o vacías pasan tal cual', async () => {
    expect(await firstValueFrom(service.urlSegura('data:image/png;base64,xx'))).toBe('data:image/png;base64,xx');
    expect(await firstValueFrom(service.urlSegura('https://cdn.test/a.png'))).toBe('https://cdn.test/a.png');
    expect(await firstValueFrom(service.urlSegura(null))).toBe('');
  });

  it('descarga el archivo del back una sola vez (caché) y entrega una URL blob:', async () => {
    const a = await firstValueFrom(service.urlSegura(RUTA));
    const b = await firstValueFrom(service.urlSegura(RUTA));
    expect(a.startsWith('blob:')).toBeTrue();
    expect(b).toBe(a);
    expect(api.log.filter((l) => l.startsWith('GET /files/')).length).toBe(1);
  });
});

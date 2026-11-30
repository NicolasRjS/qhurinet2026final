import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import axe from 'axe-core';
import { routes } from './app.routes';
import { FakeApi } from './testing/fake-api';
import { login, testProviders } from './testing/test-config';
import { IdiomaService } from './services/idioma-service';
import { MapaComponent } from './componente/mapa-component/mapa-component';
import { RecojosComponent } from './componente/recojos-component/recojos-component';
import { PublicacionesComponent } from './componente/publicaciones-component/publicaciones-component';
import { PerfilComponent } from './componente/perfil-component/perfil-component';
import { ChatsComponent } from './componente/chats-component/chats-component';
import { AccesoComponent } from './componente/acceso-component/acceso-component';

/**
 * Accesibilidad automática con axe-core (WCAG 2.0/2.1/2.2 A y AA): renderiza las pantallas
 * reales con el router y la FakeApi, abre los diálogos y paneles principales, y exige
 * cero violaciones. Corre en Chrome headless, así que también mide el contraste real.
 */
describe('Accesibilidad (axe-core)', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: testProviders(new FakeApi(), routes) });
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => localStorage.clear());

  const ir = async (url: string) => {
    await harness.navigateByUrl(url);
    harness.fixture.detectChanges();
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  };

  /** Componente de la pantalla activa (el que está dentro del router-outlet de la consola). */
  const pantalla = <T>(tipo: new (...args: never[]) => T): T => {
    const de = harness.fixture.debugElement.query((d) => d.componentInstance instanceof tipo);
    return de.componentInstance as T;
  };

  const ETIQUETAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
  // Las reglas de «página completa» (un solo <main>, h1…) dependen del documento de Karma, no de la app;
  // la estructura de cada pantalla se comprueba aparte con estructura().
  const REGLAS_DE_PAGINA = { 'page-has-heading-one': { enabled: false }, 'landmark-one-main': { enabled: false }, region: { enabled: false } };

  async function sinViolaciones(): Promise<void> {
    harness.fixture.detectChanges();
    const raiz = harness.fixture.nativeElement as HTMLElement;
    const resultado = await axe.run(raiz, {
      runOnly: { type: 'tag', values: ETIQUETAS },
      resultTypes: ['violations'],
      rules: { ...REGLAS_DE_PAGINA, 'target-size': { enabled: false } },
    });
    // Tamaño de objetivo (WCAG 2.5.8): los pines del mapa pueden quedar juntos según las coordenadas
    // reales; la excepción «equivalente» aplica porque cada pin tiene su tarjeta en la lista del mapa.
    const tamano = await axe.run({ include: [raiz], exclude: [['.pin-anuncio'], ['.pin-punto']] }, {
      runOnly: { type: 'rule', values: ['target-size'] },
      resultTypes: ['violations'],
    });
    const detalle = [...resultado.violations, ...tamano.violations].map(
      (v) => `${v.id} (${v.impact}): ${v.help} → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`,
    );
    expect(detalle).withContext('violaciones de axe').toEqual([]);
  }

  /** La pantalla tiene sus landmarks y exactamente un h1. */
  function estructura(): void {
    const raiz = harness.fixture.nativeElement as HTMLElement;
    expect(raiz.querySelectorAll('main').length).withContext('<main>').toBe(1);
    expect(raiz.querySelectorAll('h1').length).withContext('<h1>').toBe(1);
    expect(raiz.querySelector('a.saltar')).withContext('enlace «Saltar al contenido»').not.toBeNull();
  }

  /** La 404 tiene su propio <main> y h1 (sin enlace de salto: es una sola tarjeta). */
  function estructura404(): void {
    const raiz = harness.fixture.nativeElement as HTMLElement;
    expect(raiz.querySelectorAll('main').length).toBe(1);
    expect(raiz.querySelectorAll('h1').length).toBe(1);
  }

  describe('acceso', () => {
    it('login', async () => {
      await ir('/login');
      estructura();
      await sinViolaciones();
    });

    it('login con errores de validación visibles', async () => {
      await ir('/login');
      pantalla(AccesoComponent).onSubmit();
      await sinViolaciones();
      const correo = (harness.fixture.nativeElement as HTMLElement).querySelector('#acceso-email')!;
      expect(correo.getAttribute('aria-invalid')).toBe('true');
      expect(correo.getAttribute('aria-describedby')).toBe('acceso-email-error');
    });

    it('registro con errores', async () => {
      await ir('/registro');
      pantalla(AccesoComponent).onSubmit();
      estructura();
      await sinViolaciones();
    });

    it('página 404', async () => {
      await ir('/no-existe');
      estructura404();
      await sinViolaciones();
    });

    it('registro en inglés', async () => {
      TestBed.inject(IdiomaService).cambiar('en-US');
      await ir('/registro');
      await sinViolaciones();
    });
  });

  describe('consola del reciclador', () => {
    beforeEach(() => login('rec@qhurinet.pe'));

    it('mapa', async () => {
      await ir('/app/mapa');
      estructura();
      await sinViolaciones();
    });

    it('mapa con el detalle de un punto y las rutas guardadas', async () => {
      await ir('/app/mapa');
      const mapa = pantalla(MapaComponent);
      mapa.openPoint('p1');
      await sinViolaciones();
      mapa.closePoint();
      mapa.openSaved();
      await sinViolaciones();
    });

    it('mapa: diálogos de guardar ruta y de escáner', async () => {
      await ir('/app/mapa');
      const mapa = pantalla(MapaComponent);
      mapa.guardarAbierto = true;
      await sinViolaciones();
      mapa.guardarAbierto = false;
      mapa.openScanner();
      await sinViolaciones();
    });

    it('recojos con el menú de acciones y los diálogos de reprogramar y cancelar', async () => {
      await ir('/app/recojos');
      estructura();
      await sinViolaciones();
      const c = pantalla(RecojosComponent);
      c.abrirDialogo('reprogramar', c.filas[0]);
      await sinViolaciones();
      c.cerrarDialogo();
      c.abrirDialogo('cancelar', c.filas[0]);
      await sinViolaciones();
    });

    it('recojos: entrega confirmada', async () => {
      await ir('/app/recojos');
      const c = pantalla(RecojosComponent);
      c.entregaConfirmada = c.filas[0];
      await sinViolaciones();
    });

    it('chats', async () => {
      await ir('/app/chats');
      estructura();
      await sinViolaciones();
    });

    it('perfil con sus diálogos', async () => {
      await ir('/app/perfil');
      estructura();
      await sinViolaciones();
      const c = pantalla(PerfilComponent);
      c.editarAbierto = true;
      await sinViolaciones();
      c.editarAbierto = false;
      c.documentosAbierto = true;
      await sinViolaciones();
      c.documentosAbierto = false;
      c.pagoAbierto = true;
      await sinViolaciones();
    });

    it('soporte', async () => {
      await ir('/app/soporte');
      estructura();
      await sinViolaciones();
    });

    it('panel de notificaciones abierto', async () => {
      await ir('/app/mapa');
      (harness.fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.notif-button')!.click();
      await sinViolaciones();
    });
  });

  describe('consola del generador', () => {
    beforeEach(() => login('gen@qhurinet.pe'));

    it('publicar (con errores de validación)', async () => {
      await ir('/app/publicar');
      estructura();
      await sinViolaciones();
      (harness.fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.publish-button')!.click();
      await sinViolaciones();
    });

    it('anuncios con los diálogos de seguimiento y valoración', async () => {
      await ir('/app/publicaciones');
      estructura();
      await sinViolaciones();
      const c = pantalla(PublicacionesComponent);
      const fila = { id: 'g1', thread: 't1', requestId: 1, kg: '10 kg', material: 'Cartón', person: 'Marco', window: 'HOY', state: 'En camino', stateBg: '#eceee7', stateFg: '#5d6b5f', address: 'Av. Prueba 1' };
      c.entregaSeguimiento = fila;
      await sinViolaciones();
      c.entregaSeguimiento = null;
      c.entregaValorar = { ...fila, state: 'Completado' };
      await sinViolaciones();
      c.entregaValorar = null;
      c.entregaEditar = { ...fila, id: 'g3', publicationId: 3, state: 'Esperando' };
      await sinViolaciones();
      c.entregaEditar = { ...fila, id: 'g1', publicationId: 1, state: 'Reclamado' };
      await sinViolaciones();
    });

    it('chats del generador', async () => {
      await ir('/app/chats');
      const c = pantalla(ChatsComponent);
      expect(c).toBeTruthy();
      await sinViolaciones();
    });
  });
});

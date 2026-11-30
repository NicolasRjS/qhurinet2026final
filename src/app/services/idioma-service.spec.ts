import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { translateProviders } from '../testing/test-config';
import { fechaCorta, numero, t } from '../core/formato';
import { errorMessage } from '../core/http-error';
import { IdiomaService, normalizarIdioma, resolverIdioma } from './idioma-service';

describe('normalizarIdioma y resolverIdioma', () => {
  it('cualquier variante de inglés es en-US; lo demás, es-419', () => {
    expect(normalizarIdioma('en')).toBe('en-US');
    expect(normalizarIdioma('en-GB')).toBe('en-US');
    expect(normalizarIdioma('es-PE')).toBe('es-419');
    expect(normalizarIdioma('fr')).toBe('es-419');
    expect(normalizarIdioma(null)).toBe('es-419');
  });

  it('prioridad: ?lang=, luego localStorage, luego el navegador', () => {
    expect(resolverIdioma('en-US', 'es-419', 'es-PE')).toBe('en-US');
    expect(resolverIdioma(null, 'en-US', 'es-PE')).toBe('en-US');
    expect(resolverIdioma(null, null, 'en-AU')).toBe('en-US');
    expect(resolverIdioma(null, null, 'es-MX')).toBe('es-419');
    expect(resolverIdioma(null, null, undefined)).toBe('es-419');
  });
});

describe('IdiomaService', () => {
  let service: IdiomaService;
  let translate: TranslateService;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'es-419';
    TestBed.configureTestingModule({ providers: translateProviders() });
    service = TestBed.inject(IdiomaService);
    translate = TestBed.inject(TranslateService);
  });

  afterEach(() => {
    document.documentElement.lang = 'es-419';
    localStorage.clear();
  });

  it('arranca en es-419', () => {
    expect(service.idioma).toBe('es-419');
    expect(translate.instant('titulos.mapa')).toBe('Mapa');
  });

  it('cambiar() usa ngx-translate, guarda el idioma, actualiza <html lang> y avisa con el Subject', () => {
    const avisos: string[] = [];
    service.getIdiomaCambio().subscribe((l) => avisos.push(l));
    service.cambiar('en-US');
    expect(service.idioma).toBe('en-US');
    expect(translate.getCurrentLang()).toBe('en-US');
    expect(localStorage.getItem('idioma')).toBe('en-US');
    expect(document.documentElement.lang).toBe('en-US');
    expect(avisos).toEqual(['en-US']);
    expect(translate.instant('titulos.mapa')).toBe('Map');
  });

  it('cambiar() normaliza el valor recibido', () => {
    service.cambiar('en');
    expect(service.idioma).toBe('en-US');
    service.cambiar('xx');
    expect(service.idioma).toBe('es-419');
  });

  it('el formato (Intl) y la traducción de los mappers siguen al idioma activo', () => {
    expect(t('estados.enCamino')).toBe('En camino');
    expect(fechaCorta('2030-01-15T10:00:00')).toBe('15/01/2030');
    service.cambiar('en-US');
    expect(t('estados.enCamino')).toBe('On the way');
    expect(fechaCorta('2030-01-15T10:00:00')).toBe('01/15/2030');
    expect(numero(1234.5)).toBe('1,234.5');
  });

  it('errorMessage: en español muestra el mensaje del back; en inglés, el del front según el código', () => {
    const conflicto = { status: 409, error: { message: 'La publicación ya no está disponible' } };
    expect(errorMessage(conflicto)).toBe('La publicación ya no está disponible');
    expect(errorMessage({ status: 500, error: { message: 'NullPointerException' } })).toContain('servidor');
    expect(errorMessage({ status: 403, error: { message: 'La ruta no pertenece al usuario' } })).toBe('No tienes permiso para realizar esta acción.');
    service.cambiar('en-US');
    expect(errorMessage(conflicto)).toBe("This action isn't possible right now. Refresh the page and try again.");
    expect(errorMessage({ status: 0 })).toContain('server');
  });
});

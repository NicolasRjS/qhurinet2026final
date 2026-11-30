import { EnvironmentProviders, inject, Provider, provideEnvironmentInitializer } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ActivatedRoute, convertToParamMap, provideRouter, Routes, TitleStrategy } from '@angular/router';
import { provideTranslateLoader, provideTranslateService, TranslateLoader, TranslationObject } from '@ngx-translate/core';
import { Observable, of } from 'rxjs';
import { loginInterceptor } from '../interceptor/login-interceptor';
import { LoginService } from '../services/login-service';
import { IdiomaService } from '../services/idioma-service';
import { TituloStrategy } from '../core/titulo-strategy';
import { Traductor } from '../core/formato';
import { FakeApi } from './fake-api';
import { fakeBackend } from './fake-backend';
import es419 from '../../../public/i18n/es-419.json';
import enUS from '../../../public/i18n/en-US.json';

/** Diccionarios reales de public/i18n, importados para que las pruebas no salgan a la red. */
export const DICCIONARIOS: Record<string, TranslationObject> = { 'es-419': es419, 'en-US': enUS };

/**
 * Traductor simple sobre los diccionarios reales, para probar funciones puras (mappers)
 * sin TestBed: configurarFormato('es-419', traductorDe('es-419')).
 */
export function traductorDe(lang: string): Traductor {
  const dic = DICCIONARIOS[lang] ?? es419;
  return (clave, params) => {
    const valor = clave.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], dic);
    let texto = typeof valor === 'string' ? valor : clave;
    for (const [k, v] of Object.entries(params ?? {})) texto = texto.replace(new RegExp('{{\\s*' + k + '\\s*}}', 'g'), String(v));
    return texto;
  };
}

/** Loader falso de ngx-translate: entrega el diccionario al instante (sin HTTP). */
export class FakeTranslateLoader implements TranslateLoader {
  getTranslation(lang: string): Observable<TranslationObject> {
    return of(DICCIONARIOS[lang] ?? es419);
  }
}

/** Proveedores de ngx-translate para las pruebas (es-419 por defecto, loader falso). */
export function translateProviders(): (Provider | EnvironmentProviders)[] {
  return [
    provideTranslateService({ lang: 'es-419', fallbackLang: 'es-419', loader: provideTranslateLoader(FakeTranslateLoader) }),
    // Crea IdiomaService al inicio: configura el formato (Intl) y la traducción de los mappers.
    provideEnvironmentInitializer(() => inject(IdiomaService)),
    { provide: TitleStrategy, useClass: TituloStrategy },
  ];
}

/** Proveedores comunes de las pruebas: router, i18n y HttpClient con la FakeApi en lugar de la red. */
export function testProviders(api: FakeApi, routes: Routes = []): (Provider | EnvironmentProviders)[] {
  return [
    provideRouter(routes),
    provideHttpClient(withInterceptors([loginInterceptor, fakeBackend(api)])),
    ...translateProviders(),
  ];
}

/** ActivatedRoute simulado con query params (deep links) y datos de la ruta. */
export function routeWith(query: Record<string, string> = {}, data: Record<string, unknown> = {}): Provider {
  return {
    provide: ActivatedRoute,
    useValue: { snapshot: { queryParamMap: convertToParamMap(query), data }, firstChild: null },
  };
}

/** Inicia sesión contra la FakeApi (rec@… = reciclador, gen@… = generador). */
export function login(email: 'rec@qhurinet.pe' | 'gen@qhurinet.pe'): void {
  TestBed.inject(LoginService).login({ email, password: 'Secreta123' }).subscribe();
}

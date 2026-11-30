import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, TitleStrategy } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';

import { routes } from './app.routes';
import { loginInterceptor } from './interceptor/login-interceptor';
import { IdiomaService } from './services/idioma-service';
import { TituloStrategy } from './core/titulo-strategy';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient(withInterceptors([loginInterceptor])),
    // i18n: diccionarios en public/i18n/<idioma>.json (es-419 por defecto, en-US).
    provideTranslateService({
      lang: 'es-419',
      fallbackLang: 'es-419',
      loader: provideTranslateHttpLoader({ prefix: '/i18n/', suffix: '.json' }),
    }),
    // El idioma inicial (?lang=, localStorage o navegador) se carga antes del primer render.
    provideAppInitializer(() => inject(IdiomaService).iniciar()),
    { provide: TitleStrategy, useClass: TituloStrategy },
  ],
};

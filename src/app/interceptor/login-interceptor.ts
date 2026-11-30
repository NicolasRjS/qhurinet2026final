import { HttpInterceptorFn, HttpStatusCode } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { LoginService } from '../services/login-service';
import { IdiomaService } from '../services/idioma-service';

/*
  Interceptor que añade el token JWT y el idioma activo (Accept-Language) a las peticiones
  a la API, y gestiona los errores de autorización de forma centralizada.

  Registrado en app.config.ts:
  provideHttpClient(withInterceptors([loginInterceptor]))
*/
export const loginInterceptor: HttpInterceptorFn = (req, next) => {
  // Los diccionarios de idioma (/i18n/*.json) no llevan token ni cierran la sesión si fallan.
  // Se revisa antes de inyectar nada: se piden mientras IdiomaService se está creando.
  if (req.url.includes('/i18n/')) {
    return next(req);
  }
  const base = environment.apiUrl;
  // Solo las llamadas a nuestra API llevan el token y el idioma.
  if (!req.url.startsWith(base)) {
    return next(req);
  }
  const loginService = inject(LoginService);
  const idiomaService = inject(IdiomaService);
  // En /auth/* (login, registro) no se envía token y un 401 son credenciales malas.
  const esAuth = req.url.startsWith(base + '/auth/');
  const token = loginService.getToken();

  let headers = req.headers.set('Accept-Language', idiomaService.idioma);
  if (token && !esAuth) {
    headers = headers.set('Authorization', `Bearer ${token}`);
  }

  return next(req.clone({ headers })).pipe(
    catchError((error) => {
      switch (error.status) {
        case HttpStatusCode.Unauthorized: // 401: token vencido o inválido
          if (!esAuth) {
            loginService.sessionExpired();
          }
          return throwError(() => error);
        default:
          return throwError(() => error);
      }
    }),
  );
};

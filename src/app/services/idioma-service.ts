import { DOCUMENT, inject, Injectable } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { catchError, map, Observable, of, Subject, tap } from 'rxjs';
import { configurarFormato } from '../core/formato';

export type Idioma = 'es-419' | 'en-US';

/** Idiomas disponibles. El nombre va en su propio idioma (no se traduce). */
export const IDIOMAS: { codigo: Idioma; nombre: string }[] = [
  { codigo: 'es-419', nombre: 'Español (Latinoamérica)' },
  { codigo: 'en-US', nombre: 'English (US)' },
];
export const IDIOMA_POR_DEFECTO: Idioma = 'es-419';
const IDIOMA_KEY = 'idioma';

/** «en», «en-GB» o «en-US» → en-US; cualquier otro valor → es-419. */
export const normalizarIdioma = (valor: string | null | undefined): Idioma =>
  String(valor ?? '').toLowerCase().startsWith('en') ? 'en-US' : 'es-419';

/** Orden de preferencia del idioma inicial: ?lang=, luego lo guardado, luego el navegador. */
export const resolverIdioma = (param: string | null, guardado: string | null, navegador: string | null | undefined): Idioma =>
  normalizarIdioma(param || guardado || navegador);

/**
 * Idioma de la interfaz (es-419 por defecto y en-US). Cambia el idioma de ngx-translate,
 * lo guarda en localStorage, actualiza <html lang> y avisa a los componentes con un Subject
 * para que vuelvan a armar los textos que vienen de los datos (fechas, estados, kg…).
 */
@Injectable({ providedIn: 'root' })
export class IdiomaService {
  private translate: TranslateService = inject(TranslateService);
  private document: Document = inject(DOCUMENT);
  private idiomaCambio = new Subject<Idioma>();

  /** Idioma activo. */
  idioma: Idioma = IDIOMA_POR_DEFECTO;

  constructor() {
    configurarFormato(this.idioma, (clave, params) => this.translate.instant(clave, params));
  }

  /** Idioma inicial: parámetro ?lang=, luego localStorage, luego el idioma del navegador. */
  detectar(): Idioma {
    const param = new URLSearchParams(this.document.location?.search ?? '').get('lang');
    let guardado: string | null = null;
    try {
      guardado = localStorage.getItem(IDIOMA_KEY);
    } catch {
      /* sin storage */
    }
    return resolverIdioma(param, guardado, this.document.defaultView?.navigator?.language);
  }

  /**
   * Carga el idioma inicial antes del primer render (provideAppInitializer). Si el
   * diccionario no carga, la app arranca igual con el idioma por defecto.
   */
  iniciar(): Observable<Idioma> {
    return this.aplicar(this.detectar()).pipe(catchError(() => of(this.idioma)));
  }

  /** Cambia el idioma de la interfaz y lo recuerda en este navegador. */
  cambiar(lang: string): void {
    this.aplicar(normalizarIdioma(lang)).subscribe({
      next: () => {},
      error: () => {
        /* si el diccionario no carga se mantiene el idioma anterior */
      },
    });
  }

  getIdiomaCambio(): Observable<Idioma> {
    return this.idiomaCambio.asObservable();
  }

  private aplicar(lang: Idioma): Observable<Idioma> {
    return this.translate.use(lang).pipe(
      map(() => lang),
      tap(() => {
        this.idioma = lang;
        try {
          localStorage.setItem(IDIOMA_KEY, lang);
        } catch {
          /* sin storage */
        }
        this.document.documentElement.lang = lang;
        configurarFormato(lang, (clave, params) => this.translate.instant(clave, params));
        this.idiomaCambio.next(lang);
      }),
    );
  }
}

import { inject, Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { IdiomaService } from '../services/idioma-service';

/**
 * Título de la pestaña del navegador traducido. Cada ruta indica la clave del diccionario
 * en `data: { titulo: 'titulos.mapa' }`; al cambiar de idioma se vuelve a escribir.
 * Registrado en app.config.ts: { provide: TitleStrategy, useClass: TituloStrategy }.
 */
@Injectable({ providedIn: 'root' })
export class TituloStrategy extends TitleStrategy {
  private title: Title = inject(Title);
  private translate: TranslateService = inject(TranslateService);
  private idiomaService: IdiomaService = inject(IdiomaService);
  private ultimo: RouterStateSnapshot | null = null;

  constructor() {
    super();
    this.idiomaService.getIdiomaCambio().subscribe(() => {
      if (this.ultimo) this.updateTitle(this.ultimo);
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.ultimo = snapshot;
    this.title.setTitle(this.tituloDe(snapshot));
  }

  /** «Mapa · QhuriNet» a partir de la clave de la ruta más profunda que tenga `data.titulo`. */
  tituloDe(snapshot: RouterStateSnapshot): string {
    let ruta = snapshot.root;
    let clave = '';
    while (ruta) {
      const valor = ruta.data?.['titulo'];
      if (typeof valor === 'string' && valor) clave = valor;
      if (!ruta.firstChild) break;
      ruta = ruta.firstChild;
    }
    return clave ? this.translate.instant(clave) + ' · QhuriNet' : 'QhuriNet';
  }
}

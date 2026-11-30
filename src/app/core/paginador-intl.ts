import { inject, Injectable } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { TranslateService } from '@ngx-translate/core';
import { IdiomaService } from '../services/idioma-service';
import { numero } from './formato';

/** Textos del mat-paginator traducidos (se actualizan al cambiar de idioma). */
@Injectable()
export class PaginadorIntl extends MatPaginatorIntl {
  private translate: TranslateService = inject(TranslateService);
  private idiomaService: IdiomaService = inject(IdiomaService);

  constructor() {
    super();
    this.traducir();
    this.idiomaService.getIdiomaCambio().subscribe(() => {
      this.traducir();
      this.changes.next();
    });
  }

  private traducir(): void {
    this.itemsPerPageLabel = this.translate.instant('paginador.porPagina');
    this.nextPageLabel = this.translate.instant('paginador.siguiente');
    this.previousPageLabel = this.translate.instant('paginador.anterior');
    this.firstPageLabel = this.translate.instant('paginador.primera');
    this.lastPageLabel = this.translate.instant('paginador.ultima');
    this.getRangeLabel = (page: number, size: number, length: number): string => {
      if (length === 0 || size === 0) return this.translate.instant('paginador.rangoVacio', { total: numero(length) });
      const desde = page * size + 1;
      const hasta = Math.min(length, (page + 1) * size);
      return this.translate.instant('paginador.rango', { desde: numero(desde), hasta: numero(hasta), total: numero(length) });
    };
  }
}

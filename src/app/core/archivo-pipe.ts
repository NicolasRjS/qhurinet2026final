import { inject, Pipe, PipeTransform } from '@angular/core';
import { Observable } from 'rxjs';
import { ArchivoService } from '../services/archivo-service';

/**
 * `[src]="foto | archivo | async"`: convierte la ruta de un archivo del back (que exige el JWT)
 * en una URL local que el navegador puede mostrar. Ver ArchivoService.
 */
@Pipe({ name: 'archivo' })
export class ArchivoPipe implements PipeTransform {
  private archivoService: ArchivoService = inject(ArchivoService);

  transform(ruta: string | null | undefined): Observable<string> {
    return this.archivoService.urlSegura(ruta);
  }
}

import { ChangeDetectionStrategy, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Ticket, TICKET_STATES } from '../../model/support';
import { TicketSoporteService } from '../../services/ticket-soporte-service';
import { IdiomaService } from '../../services/idioma-service';

/** Tarjeta «Mis tickets»: se actualiza cada vez que se crea un ticket nuevo. */
@Component({
  selector: 'app-mis-tickets-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [TranslatePipe],
  templateUrl: './mis-tickets-component.html',
  styleUrl: './mis-tickets-component.css',
})
export class MisTicketsComponent implements OnInit, OnDestroy {
  ticketService: TicketSoporteService = inject(TicketSoporteService);
  idiomaService: IdiomaService = inject(IdiomaService);
  translate: TranslateService = inject(TranslateService);
  tickets: Ticket[] = [];
  private suscripcion: Subscription;

  ngOnInit(): void {
    this.suscripcion = this.ticketService.getListaCambio().subscribe((data) => (this.tickets = data));
    // La categoría de cada ticket se traduce al mapear: al cambiar de idioma se vuelve a pedir.
    this.suscripcion.add(this.idiomaService.getIdiomaCambio().subscribe(() => this.ticketService.actualizarLista()));
    this.ticketService.actualizarLista();
  }

  ngOnDestroy(): void {
    this.suscripcion?.unsubscribe();
  }

  colores(t: Ticket): [string, string] {
    return TICKET_STATES[t.state] ?? TICKET_STATES['abierto'];
  }

  meta(t: Ticket): string {
    return t.category + (t.evidence ? ' · ' + this.translate.instant('misTickets.evidencia', { nombre: t.evidenceName || this.translate.instant('misTickets.adjunta') }) : '');
  }
}

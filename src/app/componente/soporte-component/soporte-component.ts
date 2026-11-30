import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ContactoSoporteDTO, FaqDTO } from '../../model/ticket-soporte';
import { errorMessage } from '../../core/http-error';
import { TicketSoporteService } from '../../services/ticket-soporte-service';
import { ReportarCasoComponent } from '../reportar-caso-component/reportar-caso-component';
import { MisTicketsComponent } from '../mis-tickets-component/mis-tickets-component';

/** Pantalla Soporte (ambos roles): preguntas frecuentes, contacto telefónico (40-EP6), reporte y tickets. */
@Component({
  selector: 'app-soporte-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ReportarCasoComponent, MisTicketsComponent, TranslatePipe],
  templateUrl: './soporte-component.html',
  styleUrl: './soporte-component.css',
})
export class SoporteComponent implements OnInit {
  ticketService: TicketSoporteService = inject(TicketSoporteService);

  faqs: FaqDTO[] = [];
  faqsCargando = true;
  faqsError = '';
  /** Teléfono y horario del equipo (GET /support/contact). */
  contacto: ContactoSoporteDTO | null = null;
  contactoCargando = true;
  contactoError = '';
  /** Preguntas abiertas (la primera arranca abierta). */
  abiertas: Record<number, boolean> = { 0: true };

  ngOnInit(): void {
    this.ticketService.faqs().subscribe({
      next: (data) => {
        this.faqs = data;
        this.faqsCargando = false;
      },
      error: (err) => {
        this.faqsCargando = false;
        this.faqsError = errorMessage(err);
      },
    });
    this.ticketService.contacto().subscribe({
      next: (c) => {
        this.contacto = c;
        this.contactoCargando = false;
      },
      error: (err) => {
        this.contactoCargando = false;
        this.contactoError = errorMessage(err);
      },
    });
  }

  /** Enlace tel: con solo dígitos y «+». */
  telefonoHref(): string {
    return 'tel:' + String(this.contacto?.telefono ?? '').replace(/[^\d+]/g, '');
  }

  toggleFaq(i: number): void {
    this.abiertas = { ...this.abiertas, [i]: !this.abiertas[i] };
  }
}

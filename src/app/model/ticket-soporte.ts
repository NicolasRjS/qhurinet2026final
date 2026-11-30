export class FaqDTO {
  pregunta: string;
  respuesta: string;
}

/** GET /support/contact (40-EP6). */
export class ContactoSoporteDTO {
  telefono: string;
  horarioAtencion: string;
}

export class TicketSoporteDTO {
  id: number;
  categoria: string;
  estado: string;
  asunto: string;
  descripcion: string;
  evidenciaUrl: string | null;
  fechaCreacion: string;
}

export class CrearTicketDTO {
  categoria: string;
  asunto: string;
  descripcion: string;
  solicitudId?: number | null;
}

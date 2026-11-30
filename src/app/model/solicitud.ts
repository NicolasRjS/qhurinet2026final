// DTOs de solicitudes de recolección (SolicitudRecoleccionController).

export class SolicitudDTO {
  id: number;
  publicacionId: number;
  estado: string;
  prioritaria: boolean;
  fechaCoordinada: string | null;
  franjaHoraria: string | null;
}

export class MiSolicitudDTO {
  id: number;
  cantidad: number;
  material: string;
  direccion: string;
  estado: string;
  prioritaria: boolean;
  contraparte: string;
  fechaCoordinada: string | null;
  publicacionId: number | null;
  franjaHoraria: string | null;
  unidadMedida: string | null;
}

export class DetalleSolicitudDTO {
  solicitud: SolicitudDTO;
  generadorId: number;
  recolectorId: number;
  contraparte: string;
  material: string;
  cantidad: number;
  unidadMedida: string;
  direccion: string;
}

export class CodigoQrDTO {
  codigoQr: string;
  qrValidado: boolean;
}

/** GET /collection-requests/{id}/tracking (409 si el recolector aún no envía su ubicación). */
export class SeguimientoDTO {
  solicitudId: number;
  estado: string;
  fechaCoordinada?: string | null;
  recolector: string;
  destino: string;
  latitudDestino?: number | null;
  longitudDestino?: number | null;
  minutosEstimados: number | null;
  latitudActual: number | null;
  longitudActual: number | null;
  fechaActualizacion?: string | null;
}

/** Cuerpo de PUT /collection-requests/{id}/location (lo envía el reciclador en camino). */
export class UbicacionDTO {
  latitud: number;
  longitud: number;
}

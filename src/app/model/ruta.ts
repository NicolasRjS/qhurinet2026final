// DTOs de las rutas guardadas del reciclador (RutaRecoleccionController, END-36 a END-40).
// El back solo guarda paradas que son puntos de reciclaje (puntoReciclajeId + orden).

export class ParadaRutaDTO {
  puntoReciclajeId: number;
  orden: number;
  nombre?: string | null;
  direccion?: string | null;
  latitud?: number | null;
  longitud?: number | null;
}

/** Cuerpo de POST /routes. */
export class CrearRutaDTO {
  nombre: string;
  descripcion: string;
  fechaRuta: string;
  distanciaTotalKm: number;
  tiempoEstimadoMin: number;
  paradas: ParadaRutaDTO[];
}

/** Respuesta de POST /routes y GET /routes/{id}. */
export class RutaDTO {
  id: number;
  nombre: string;
  descripcion: string | null;
  fechaRuta: string | null;
  distanciaTotalKm: number;
  tiempoEstimadoMin: number;
  fechaCreacion: string;
  paradas: ParadaRutaDTO[];
}

/** Elemento de GET /routes. */
export class RutaResumenDTO {
  id: number;
  nombre: string;
  descripcion: string | null;
  distanciaTotalKm: number;
  tiempoEstimadoMin: number;
  totalParadas: number;
}

/** Respuesta de POST /routes/optimize (OSRM en el back). */
export class RutaOptimizadaDTO {
  paradas: { puntoReciclajeId: number; orden: number }[];
  distanciaTotalKm: number;
  tiempoEstimadoMin: number;
}

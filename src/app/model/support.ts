// Soporte: tickets, categorías y opciones de pago del anuncio.

export class Ticket {
  id: string;
  title: string;
  /** Categoría ya traducida. */
  category: string;
  /** Estado interno: abierto o cerrado. */
  state: string;
  evidence?: boolean;
  evidenceName?: string;
}

export const TICKET_STATES: Record<string, [string, string]> = {
  abierto: ['#e7edf3', '#3d5a73'],
  cerrado: ['#eef2e4', '#3f6224'],
};

// Categorías de ticket del backend (valor → clave de la etiqueta).
export const TICKET_CATEGORIES: Record<string, string> = {
  problema_con_recolector: 'tickets.categorias.problemaRecolector',
  problema_con_generador: 'tickets.categorias.problemaGenerador',
  material_no_coincide: 'tickets.categorias.materialNoCoincide',
  error_en_plataforma: 'tickets.categorias.errorPlataforma',
  otro: 'tickets.categorias.otro',
};
/** Valores de categoría que puede elegir el usuario al reportar un caso. */
export const REPORT_CATEGORIES = Object.keys(TICKET_CATEGORIES);

/** Opciones de pago del anuncio: valor (sin_pago o el metodoPago del back) → clave de la etiqueta. */
export const PAY_OPTIONS: { value: string; label: string }[] = [
  { value: 'sin_pago', label: 'pagos.opciones.sinPago' },
  { value: 'yape', label: 'pagos.opciones.yape' },
  { value: 'efectivo', label: 'pagos.opciones.efectivo' },
];

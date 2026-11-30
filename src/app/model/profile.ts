// Perfil, documentos de verificación y métodos de pago (datos del backend).

export class Profile {
  name: string;
  email: string;
  phone: string;
  bio: string;
  mats: string[];
  photo: string;
}

export const PROFILE_EMPTY: Profile = { name: '', email: '', phone: '', bio: '', mats: [], photo: '' };

export class VerificationDoc {
  id: string;
  type: string;
  /** Nombre ya traducido. */
  name: string;
  /** Estado interno: aprobado, pendiente o rechazado. */
  state: string;
  date: string;
}

/** Tipos de documento: valor enviado al back (en minúsculas) → clave de la etiqueta. */
export const DOC_TYPES: { value: string; label: string }[] = [
  { value: 'DNI', label: 'documentos.tipos.dni' },
  { value: 'RUC', label: 'documentos.tipos.ruc' },
  { value: 'OTRO', label: 'documentos.tipos.otro' },
];

export class PayKindInfo {
  /** Clave del nombre del medio de pago. */
  label: string;
  /** Clave del sello corto. */
  short: string;
  bg: string;
  fg: string;
  /** Clave de la etiqueta del campo (vacía si no pide dato). */
  field: string;
  placeholder: string;
}

export const PAY_KINDS: Record<string, PayKindInfo> = {
  yape: { label: 'pagos.tipos.yape', short: 'pagos.sellos.yape', bg: '#742284', fg: '#ffffff', field: 'pagos.campos.celular', placeholder: '+51 9xx xxx xxx' },
  plin: { label: 'pagos.tipos.plin', short: 'pagos.sellos.plin', bg: '#0f7c7d', fg: '#ffffff', field: 'pagos.campos.celular', placeholder: '+51 9xx xxx xxx' },
  tarjeta: { label: 'pagos.tipos.tarjeta', short: 'pagos.sellos.tarjeta', bg: '#1a1f71', fg: '#ffffff', field: 'pagos.campos.tarjeta', placeholder: '4821' },
  transferencia: { label: 'pagos.tipos.transferencia', short: 'pagos.sellos.transferencia', bg: '#3d4a3f', fg: '#ffffff', field: 'pagos.campos.cci', placeholder: '002-123-456789012345-67' },
  efectivo: { label: 'pagos.tipos.efectivo', short: 'pagos.sellos.efectivo', bg: '#4c7a2f', fg: '#ffffff', field: '', placeholder: '' },
};

/** Método de pago tal como se lista en el perfil (textos ya traducidos). */
export class PayMethodView {
  id: string;
  label: string;
  bg: string;
  fg: string;
  detail: string;
  isDefault: boolean;
  canUse: boolean;
}

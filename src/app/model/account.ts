// Cuentas, roles, pestañas y cabeceras. Dos tipos de cuenta ↔ dos roles del backend
// (generador / recolector). El rol lo dicta el servidor al iniciar sesión.
// Los textos son claves del diccionario (public/i18n/*.json), no texto fijo.

export type AccountType = 'ciudadano' | 'bodega';
export type Role = 'reciclador' | 'generador';
export type AuthMode = 'login' | 'register';
export type Tab = 'mapa' | 'recojos' | 'chats' | 'publicar' | 'publicaciones' | 'perfil' | 'soporte';

export class AccountTypeInfo {
  key: AccountType;
  /** Clave del nombre del tipo de cuenta. */
  label: string;
  /** Clave de la descripción corta. */
  hint: string;
  role: Role;
  /** id del rol en la tabla `roles` del backend (data.sql: generador=1, recolector=2). */
  rolId: number;
}

export const ACCOUNT_TYPES: Record<AccountType, AccountTypeInfo> = {
  ciudadano: { key: 'ciudadano', label: 'cuentas.ciudadano.nombre', hint: 'cuentas.ciudadano.pista', role: 'reciclador', rolId: 2 },
  bodega: { key: 'bodega', label: 'cuentas.bodega.nombre', hint: 'cuentas.bodega.pista', role: 'generador', rolId: 1 },
};

export const ACCOUNT_TYPE_LIST: AccountTypeInfo[] = Object.values(ACCOUNT_TYPES);

// Pestañas por rol, en orden de la barra lateral.
export const RECICLADOR_TABS: Tab[] = ['mapa', 'recojos', 'chats', 'perfil', 'soporte'];
export const GENERADOR_TABS: Tab[] = ['publicar', 'publicaciones', 'chats', 'perfil', 'soporte'];

/** Clave del nombre de cada pestaña en la barra lateral. */
export const TAB_LABELS: Record<Tab, string> = {
  mapa: 'nav.mapa',
  recojos: 'nav.recojos',
  chats: 'nav.chats',
  publicar: 'nav.publicar',
  publicaciones: 'nav.publicaciones',
  perfil: 'nav.perfil',
  soporte: 'nav.soporte',
};

/** Claves del título y del subtítulo (por defecto) de la cabecera por pestaña. */
export const HEADERS: Record<Tab, [string, string]> = {
  mapa: ['cabecera.mapa.titulo', 'cabecera.mapa.meta'],
  recojos: ['cabecera.recojos.titulo', 'cabecera.recojos.meta'],
  chats: ['cabecera.chats.titulo', 'cabecera.chats.meta'],
  publicar: ['cabecera.publicar.titulo', 'cabecera.publicar.meta'],
  publicaciones: ['cabecera.publicaciones.titulo', 'cabecera.publicaciones.meta'],
  perfil: ['cabecera.perfil.titulo', 'cabecera.perfil.meta'],
  soporte: ['cabecera.soporte.titulo', 'cabecera.soporte.meta'],
};

/** Pantalla inicial de cada rol. */
export const homeFor = (role: Role): Tab => (role === 'generador' ? 'publicar' : 'mapa');

import { AdView, RouteLocation } from '../model/ad';
import { Delivery, SLOT_HOURS } from '../model/delivery';
import { RecyclingPoint, PointTypeKey, POINT_TYPES } from '../model/point';
import { MATERIALS } from '../model/material';
import { MiPublicacionDTO, PublicacionDTO } from '../model/publicacion';
import { MiSolicitudDTO } from '../model/solicitud';
import { PuntoReciclajeDTO } from '../model/punto-reciclaje';
import { NotificacionDTO, Notificacion } from '../model/notificacion';
import { TicketSoporteDTO } from '../model/ticket-soporte';
import { DocumentoVerificacionDTO } from '../model/documento';
import { PerfilUsuarioDTO, MetodoPagoUsuarioDTO } from '../model/perfil-usuario';
import { PayMethodView, PAY_KINDS, Profile, VerificationDoc } from '../model/profile';
import { Ticket, TICKET_CATEGORIES } from '../model/support';
import { fmtPhone, isoDate } from './utilidades';
import { cantidad, diaMes, distancia, fechaCorta, hora, horaDelDia, numero, t, tiempoRelativo } from './formato';

// Conversión de los DTO del backend a los modelos de la vista. Los textos se arman con el
// idioma activo (core/formato.ts); al cambiar de idioma, las pantallas vuelven a mapear.

const norm = (t: string): string => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Nombre de la categoría del backend («cartón», «PET», «plástico»…) → clave del catálogo del front. */
export const matKey = (nombre: string): string => {
  const k = norm(nombre);
  return ['carton', 'pet', 'vidrio', 'metal', 'plastico', 'papel', 'electronicos', 'organico'].includes(k) ? k : 'carton';
};

/** Nombre del material traducido si es del catálogo; si no, el nombre del back con mayúscula. */
export const nombreMaterial = (nombre: string | null | undefined): string => {
  const k = norm(nombre ?? '');
  return MATERIALS[k] ? t(MATERIALS[k].label) : cap(nombre);
};

// ---------------------------------------------------------------- formato
/** Número con el separador decimal del idioma activo. */
export const fmtNum = (n: number | null | undefined, digits = 1): string => numero(n, digits);
export const kgLabel = (cant: number | null | undefined, unidad?: string | null): string => cantidad(cant, unidad);
export const cap = (t: string | null | undefined): string => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');

/** Rango horario de una franja según el idioma («12:00–18:00» · «12:00 PM–6:00 PM»). */
export const rangoFranja = (franja: string): string => {
  const horas = SLOT_HOURS[franja];
  return horas ? horaDelDia(horas[0]) + '–' + horaDelDia(horas[1]) : franja;
};

/** Ventana compacta del prototipo: «HOY 12:00–18:00», «MAÑ 08:00–12:00», «AYER», «HACE 2 D» o «15/01». */
export const windowLabel = (fecha: string | null | undefined, franja: string | null | undefined, now = new Date()): string => {
  const range = franja ? rangoFranja(franja) : '';
  if (!fecha) return range || t('formato.porCoordinar');
  const [y, m, d] = fecha.slice(0, 10).split('-').map(Number);
  const dia = new Date(y, m - 1, d);
  const diff = Math.round((dia.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
  const day = diff === 0 ? t('formato.hoy') : diff === 1 ? t('formato.manana') : diff === -1 ? t('formato.ayer')
    : diff < -1 ? t('formato.haceDias', { n: -diff }) : diaMes(dia);
  return diff < -1 ? day : day + (range ? ' ' + range : '');
};

export const relativeTime = (iso: string | null | undefined, now = Date.now()): string => tiempoRelativo(iso, now);

/** Estado de la solicitud del backend → estado interno de la fila (se muestra con ESTADO_CLAVE). */
export const REQUEST_STATE: Record<string, string> = {
  creada: 'Creada', coordinada: 'Coordinada', en_camino: 'En camino', ejecutada: 'Completado', cancelada: 'Cancelado',
};
export const ACTIVE_STATES = ['Creada', 'Coordinada', 'En camino', 'Reprogramado', 'Esperando', 'Reclamado'];
/** Pestañas de la tabla: Activos / Completados / Cancelados. */
export type DeliveryTab = 'activos' | 'completados' | 'cancelados';
export const stateTab = (state: string): DeliveryTab =>
  state === 'Completado' ? 'completados' : state === 'Cancelado' ? 'cancelados' : 'activos';

const NEUTRAL = { stateBg: '#eceee7', stateFg: '#5d6b5f' };

export function toPickup(d: MiSolicitudDTO): Delivery {
  const state = REQUEST_STATE[d.estado] ?? d.estado;
  return {
    id: 'r' + d.id, thread: 't' + d.id, code: 'QH-R' + d.id, requestId: d.id, publicationId: d.publicacionId ?? undefined,
    kg: kgLabel(d.cantidad, d.unidadMedida), material: nombreMaterial(d.material), place: d.direccion, person: d.contraparte,
    window: windowLabel(d.fechaCoordinada, d.franjaHoraria), date: d.fechaCoordinada?.slice(0, 10), slot: d.franjaHoraria ?? undefined,
    state, priority: !!d.prioritaria, ...NEUTRAL,
  };
}

/** `solicitudEstado`: estado de la solicitud vigente (el DTO de «mis publicaciones» solo trae el de la publicación). */
export function toPublication(d: MiPublicacionDTO, solicitudEstado?: string): Delivery {
  const state = d.estado === 'recolectado' ? 'Completado'
    : d.estado === 'cancelado' ? 'Cancelado'
    : d.estado === 'reservado' ? (solicitudEstado === 'en_camino' ? 'En camino' : 'Reclamado')
    : 'Esperando';
  return {
    id: 'g' + d.id, thread: d.solicitudId ? 't' + d.solicitudId : '', requestId: d.solicitudId ?? undefined, publicationId: d.id,
    kg: kgLabel(d.cantidad, d.unidadMedida), material: nombreMaterial(d.material), posted: t('mapeo.publicado', { tiempo: relativeTime(d.fechaPublicacion) }),
    person: d.reciclador || t('mapeo.sinReclamar'), personFg: d.reciclador ? '#3d4a3f' : '#5f6a5c',
    window: windowLabel(d.fechaCoordinada, d.franjaHoraria), state, ...NEUTRAL,
  };
}

// ---------------------------------------------------------------- geografía
/** Centro de referencia (San Isidro) para distancias cuando no hay geolocalización. */
export const CITY_CENTER = { lat: -12.0975, lng: -77.0365 };
const BOX = { minLat: -12.2, maxLat: -12.02, minLng: -77.1, maxLng: -76.95 };
const clamp = (n: number) => Math.max(4, Math.min(96, Math.round(n)));
/** lat/lng → coordenadas relativas (0-100) del mapa dibujado. */
export const project = (lat: number | null, lng: number | null): { x: number; y: number } => ({
  x: clamp(((Number(lng ?? CITY_CENTER.lng) - BOX.minLng) / (BOX.maxLng - BOX.minLng)) * 100),
  y: clamp(((BOX.maxLat - Number(lat ?? CITY_CENTER.lat)) / (BOX.maxLat - BOX.minLat)) * 100),
});
export const haversineKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }): number => {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

export function toAd(d: PublicacionDTO, origin = CITY_CENTER): AdView {
  const dist = haversineKm(origin, { lat: Number(d.latitud ?? origin.lat), lng: Number(d.longitud ?? origin.lng) });
  const { x, y } = project(d.latitud, d.longitud);
  return {
    id: 'a' + d.id, publicationId: d.id, kgNum: Number(d.cantidad), kg: kgLabel(d.cantidad, d.unidadMedida),
    mat: matKey(d.categoriaMaterialNombre), material: nombreMaterial(d.categoriaMaterialNombre),
    place: d.generadorNombreCompleto + ' · ' + d.direccion + (d.distrito ? ', ' + d.distrito : ''),
    distKm: dist, dist: distancia(dist).toUpperCase(), eta: t('mapeo.eta', { min: Math.max(1, Math.round((dist / 15) * 60)) }).toUpperCase(),
    window: windowLabel(d.fechaDisponibilidad, d.franjaHoraria).toUpperCase(), x, y,
    today: !!d.fechaDisponibilidad && d.fechaDisponibilidad.slice(0, 10) === isoDate(new Date()),
    publicadoEn: d.fechaPublicacion ? new Date(d.fechaPublicacion).getTime() : 0,
  };
}

export function toPoint(d: PuntoReciclajeDTO, origin = CITY_CENTER): RecyclingPoint {
  const { x, y } = project(d.latitud, d.longitud);
  const type = (d.tipo in POINT_TYPES ? d.tipo : 'acopio') as PointTypeKey;
  return {
    id: 'p' + d.id, name: d.nombre, type, address: d.direccion, district: d.distrito, x, y, hours: d.horarioAtencion,
    rating: Number(d.calificacionPromedio ?? 0),
    distance: haversineKm(origin, { lat: Number(d.latitud), lng: Number(d.longitud) }),
    materials: [...new Set((d.materiales ?? []).map((m) => matKey(m.nombre)))],
  };
}

export const toLocation = (a: AdView, pickup: string | null): RouteLocation => ({
  id: a.id, name: a.place.split(' · ')[0], detail: a.material, x: a.x, y: a.y, kg: a.kgNum, pickup,
});

// ---------------------------------------------------------------- notificaciones, soporte y perfil
export function toNotificacion(n: NotificacionDTO): Notificacion {
  const cut = n.mensaje.search(/[.:]/);
  return {
    id: 'n' + n.id, apiId: n.id, title: cut > 0 && cut < 48 ? n.mensaje.slice(0, cut) : t('notificaciones.tituloGenerico'), text: n.mensaje,
    time: (fechaCorta(n.fechaCreacion) + ' · ' + hora(n.fechaCreacion)).toUpperCase(), read: n.leida,
  };
}

export function toTicket(tk: TicketSoporteDTO): Ticket {
  const categoria = TICKET_CATEGORIES[tk.categoria];
  return {
    id: '#' + tk.id, title: tk.asunto, category: categoria ? t(categoria) : tk.categoria,
    state: tk.estado === 'cerrado' ? 'cerrado' : 'abierto', evidence: !!tk.evidenciaUrl, evidenceName: tk.evidenciaUrl ? t('misTickets.adjunta') : '',
  };
}

const DOC_LABELS: Record<string, string> = { dni: 'documentos.nombres.dni', ruc: 'documentos.nombres.ruc', otro: 'documentos.nombres.otro' };

export function toDocumento(d: DocumentoVerificacionDTO): VerificationDoc {
  return {
    id: 'd' + d.id, type: d.tipo.toUpperCase(), name: t(DOC_LABELS[d.tipo.toLowerCase()] ?? 'documentos.nombres.generico'),
    state: (d.estado || 'pendiente').toLowerCase(), date: fechaCorta(d.fechaSubida),
  };
}

export function toProfile(p: PerfilUsuarioDTO): Profile {
  return {
    name: p.nombreCompleto, email: p.email, phone: fmtPhone(p.telefono), bio: p.descripcion ?? '',
    mats: (p.materiales ?? []).map((m) => matKey(m.nombre)), photo: p.fotoPerfilUrl ?? '',
  };
}

export function toPayMethod(m: MetodoPagoUsuarioDTO): PayMethodView {
  const kind = PAY_KINDS[m.tipo] ?? PAY_KINDS['efectivo'];
  const dato = m.dato ?? '';
  const detail = m.tipo === 'tarjeta' ? '•••• ' + dato
    : ['yape', 'plin'].includes(m.tipo) ? dato.replace(/^(\d{3})\d{3}(\d{3})$/, '$1 ••• $2')
    : m.tipo === 'transferencia' ? '•••• ' + dato.slice(-4) : t('pagos.enMano');
  return { id: 'm' + m.id, label: t(kind.short), bg: kind.bg, fg: kind.fg, detail, isDefault: !!m.predeterminado, canUse: !m.predeterminado };
}

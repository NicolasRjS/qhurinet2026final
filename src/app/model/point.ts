// Puntos fijos de reciclaje y sus tipos.

export type PointTypeKey = 'acopio' | 'bodega' | 'reciclador' | 'municipal';

export class RecyclingPoint {
  id: string;
  name: string;
  type: PointTypeKey;
  address: string;
  district: string;
  x: number;
  y: number;
  hours: string;
  rating: number;
  distance: number;
  materials: string[];
}

/** `label` es la clave del diccionario con el nombre del tipo de punto. */
export const POINT_TYPES: Record<PointTypeKey, { label: string }> = {
  acopio: { label: 'puntos.tipos.acopio' },
  bodega: { label: 'puntos.tipos.bodega' },
  reciclador: { label: 'puntos.tipos.reciclador' },
  municipal: { label: 'puntos.tipos.municipal' },
};

export const POINT_TYPE_KEYS = Object.keys(POINT_TYPES) as PointTypeKey[];

/** Punto de reciclaje tal como se dibuja en la lista, los pines y el detalle (textos ya traducidos). */
export class PuntoMapa extends RecyclingPoint {
  typeLabel: string;
  pinLabel: string;
  distanceLabel: string;
  ratingLabel: string;
  tags: string[];
  inRoute: boolean;
  selected: boolean;
  stopNumber: number;
  routeLabel: string;
  routeHint: string;
}

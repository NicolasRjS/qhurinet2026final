// Distritos de Lima con coordenadas aproximadas: el backend exige latitud/longitud al publicar
// y al editar una publicación. Los nombres son propios (no se traducen).

export const DISTRICTS: Record<string, { lat: number; lng: number }> = {
  'San Isidro': { lat: -12.0974, lng: -77.0367 }, Miraflores: { lat: -12.1218, lng: -77.0296 },
  Magdalena: { lat: -12.0897, lng: -77.0709 }, 'Jesús María': { lat: -12.0774, lng: -77.0472 },
  Lince: { lat: -12.0841, lng: -77.0361 }, Surquillo: { lat: -12.1135, lng: -77.0186 },
  Barranco: { lat: -12.1456, lng: -77.0204 }, Surco: { lat: -12.1322, lng: -76.9967 },
  'San Borja': { lat: -12.101, lng: -76.993 }, 'Pueblo Libre': { lat: -12.0724, lng: -77.0632 },
  'San Miguel': { lat: -12.0773, lng: -77.0888 },
};

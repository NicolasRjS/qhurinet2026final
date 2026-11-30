// Enlaces externos del front.

// Landing de QhuriNet en Vercel (sin «/» final). Atiende la ruta /terminos y lee el
// parámetro ?lang=es-419 | en-US.
export const URL_LANDING = 'https://qhurinet-landing-page.vercel.app';

/** Términos y Condiciones de la landing en el idioma indicado (es-419 o en-US). */
export const urlTerminos = (idioma: string): string => URL_LANDING + '/terminos?lang=' + idioma;

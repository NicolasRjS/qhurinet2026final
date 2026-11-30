import { ComponentFixture, TestBed } from '@angular/core/testing';
import { translateProviders } from '../../testing/test-config';
import { IdiomaService } from '../../services/idioma-service';
import { URL_LANDING, urlTerminos } from '../../core/enlaces';
import { PieComponent } from './pie-component';

// Pie de página: enlace a los Términos y Condiciones de la landing en el idioma activo.
describe('PieComponent', () => {
  let fixture: ComponentFixture<PieComponent>;
  const enlace = () => (fixture.nativeElement as HTMLElement).querySelector('a') as HTMLAnchorElement;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ imports: [PieComponent], providers: translateProviders() });
    fixture = TestBed.createComponent(PieComponent);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('urlTerminos arma la URL de la landing con ?lang=', () => {
    expect(urlTerminos('en-US')).toBe(URL_LANDING + '/terminos?lang=en-US');
  });

  it('es un <footer> con el enlace traducido que abre en otra pestaña de forma segura', () => {
    expect((fixture.nativeElement as HTMLElement).querySelector('footer')).not.toBeNull();
    const a = enlace();
    expect(a.textContent).toContain('Términos y condiciones');
    expect(a.textContent).toContain('se abre en una pestaña nueva');
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toContain('noopener');
    expect(a.getAttribute('href')).toBe(URL_LANDING + '/terminos?lang=es-419');
  });

  it('al cambiar a inglés cambia el texto y el ?lang= del enlace', () => {
    TestBed.inject(IdiomaService).cambiar('en-US');
    fixture.detectChanges();
    expect(enlace().textContent).toContain('Terms and conditions');
    expect(enlace().getAttribute('href')).toBe(URL_LANDING + '/terminos?lang=en-US');
  });
});

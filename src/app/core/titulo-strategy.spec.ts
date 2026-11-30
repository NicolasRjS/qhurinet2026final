import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { translateProviders } from '../testing/test-config';
import { IdiomaService } from '../services/idioma-service';

@Component({ template: '' })
class VaciaComponent {}

// El título de la pestaña sale de la clave `data.titulo` de la ruta, traducida.
describe('TituloStrategy', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'mapa', component: VaciaComponent, data: { titulo: 'titulos.mapa' } },
          { path: 'padre', data: { titulo: 'titulos.perfil' }, children: [{ path: 'hijo', component: VaciaComponent, data: { titulo: 'titulos.soporte' } }] },
          { path: 'sin-titulo', component: VaciaComponent },
        ]),
        ...translateProviders(),
      ],
    });
  });

  afterEach(() => localStorage.clear());

  it('traduce la clave de la ruta y añade la marca', async () => {
    await RouterTestingHarness.create('/mapa');
    expect(TestBed.inject(Title).getTitle()).toBe('Mapa · QhuriNet');
  });

  it('usa la ruta más profunda que tenga título', async () => {
    await RouterTestingHarness.create('/padre/hijo');
    expect(TestBed.inject(Title).getTitle()).toBe('Soporte · QhuriNet');
  });

  it('sin clave deja solo la marca', async () => {
    await RouterTestingHarness.create('/sin-titulo');
    expect(TestBed.inject(Title).getTitle()).toBe('QhuriNet');
  });

  it('al cambiar de idioma vuelve a escribir el título', async () => {
    await RouterTestingHarness.create('/mapa');
    TestBed.inject(IdiomaService).cambiar('en-US');
    expect(TestBed.inject(Title).getTitle()).toBe('Map · QhuriNet');
    await TestBed.inject(Router).navigateByUrl('/padre/hijo');
    expect(TestBed.inject(Title).getTitle()).toBe('Support · QhuriNet');
  });
});

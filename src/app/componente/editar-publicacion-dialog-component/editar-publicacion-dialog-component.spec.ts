import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FakeApi } from '../../testing/fake-api';
import { login, testProviders } from '../../testing/test-config';
import { Delivery } from '../../model/delivery';
import { EditarPublicacionDialogComponent } from './editar-publicacion-dialog-component';

// «Ver anuncio» del generador: PUT /publications/{id} y foto (POST / DELETE /photo).
describe('EditarPublicacionDialogComponent', () => {
  let fixture: ComponentFixture<EditarPublicacionDialogComponent>;
  let c: EditarPublicacionDialogComponent;
  let api: FakeApi;
  const fila = (publicationId: number): Delivery => ({
    id: 'g' + publicationId, thread: '', publicationId, kg: '30 kg', material: 'Vidrio', person: '—', window: '', state: 'Esperando', stateBg: '', stateFg: '',
  });

  function setup(publicationId: number) {
    localStorage.clear();
    api = new FakeApi();
    TestBed.configureTestingModule({ imports: [EditarPublicacionDialogComponent], providers: testProviders(api) });
    login('gen@qhurinet.pe');
    fixture = TestBed.createComponent(EditarPublicacionDialogComponent);
    c = fixture.componentInstance;
    c.entrega = fila(publicationId);
    fixture.detectChanges();
  }

  const archivo = () => new File(['x'], 'carton.jpg', { type: 'image/jpeg' });
  /** Simula elegir un archivo: readFile usa FileReader (asíncrono), así que se espera a que termine. */
  async function elegirFoto(): Promise<void> {
    const input = (fixture.nativeElement as HTMLElement).querySelector('input[type="file"]') as HTMLInputElement;
    const dt = new DataTransfer();
    dt.items.add(archivo());
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
    await new Promise((r) => setTimeout(r, 50));
    fixture.detectChanges();
  }

  it('carga la publicación disponible y guarda los cambios con PUT', () => {
    setup(3);
    expect(api.log).toContain('GET /publications/3');
    expect(c.editable()).toBeTrue();
    expect(c.form.value.direccion).toBe('Av. Prueba 3');
    c.form.patchValue({ cantidad: '45', direccion: 'Jr. Nuevo 123', fecha: '2099-05-05' });
    const emitido = jasmine.createSpy('guardado');
    c.guardado.subscribe(emitido);
    c.guardar();
    expect(api.calls).toContain('updatePublication:3');
    expect(api.pubs[2].cantidad).toBe(45);
    expect(api.pubs[2].direccion).toBe('Jr. Nuevo 123');
    expect(emitido).toHaveBeenCalled();
  });

  it('valida cantidad, fecha y dirección antes de enviar', () => {
    setup(3);
    c.form.patchValue({ cantidad: '0', direccion: ' ', fecha: '2000-01-01' });
    c.guardar();
    expect(Object.keys(c.errores).sort()).toEqual(['cantidad', 'direccion', 'fecha']);
    expect(api.calls).not.toContain('updatePublication:3');
  });

  it('una publicación reclamada se muestra en solo lectura', () => {
    setup(1);
    expect(c.editable()).toBeFalse();
    expect(c.form.disabled).toBeTrue();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('solo se puede ver');
    expect((fixture.nativeElement as HTMLElement).querySelector('form')).toBeNull();
  });

  it('sube la foto (POST /photo), la muestra con el token (GET /files) y la quita (DELETE /photo)', async () => {
    setup(3);
    await elegirFoto();
    expect(api.calls).toContain('uploadPhoto:3');
    expect(c.publicacion?.fotoUrl).toContain('/api/v1/files/');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(api.log.some((l) => l.startsWith('GET /files/'))).toBeTrue();
    const img = (fixture.nativeElement as HTMLElement).querySelector('img.foto') as HTMLImageElement;
    expect(img.src.startsWith('blob:')).toBeTrue();
    c.quitarFoto();
    expect(api.calls).toContain('deletePhoto:3');
    expect(c.publicacion?.fotoUrl).toBeNull();
  });
});

import { ChangeDetectionStrategy, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, debounceTime, map, Observable, of, Subject, Subscription, switchMap } from 'rxjs';
import { ErrorStateMatcher, provideNativeDateAdapter } from '@angular/material/core';
import { MatButton } from '@angular/material/button';
import { MatDatepicker, MatDatepickerInput, MatDatepickerToggle } from '@angular/material/datepicker';
import { MatFormField, MatPrefix, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { DateAdapter } from '@angular/material/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { CategoriaMaterialDTO, ClasificacionMaterialDTO } from '../../model/categoria-material';
import { CrearPublicacionDTO } from '../../model/publicacion';
import { MAT_ORDER, MATERIALS } from '../../model/material';
import { SLOT_LABELS, SLOT_OPTIONS, TIME_SLOTS } from '../../model/delivery';
import { PAY_OPTIONS } from '../../model/support';
import { DISTRICTS } from '../../model/distrito';
import { PublicacionService } from '../../services/publicacion-service';
import { CategoriaMaterialService } from '../../services/categoria-material-service';
import { PerfilService } from '../../services/perfil-service';
import { LoginService } from '../../services/login-service';
import { IdiomaService } from '../../services/idioma-service';
import { matKey } from '../../core/mappers';
import { isoDate, readFile, todayDate } from '../../core/utilidades';
import { errorMessage } from '../../core/http-error';
import { fechaCorta } from '../../core/formato';
import { VistaPreviaAnuncioComponent } from '../vista-previa-anuncio-component/vista-previa-anuncio-component';

/** Distritos de Lima con coordenadas (ver model/distrito.ts). */
export { DISTRICTS } from '../../model/distrito';

/** Límite de la nota: tope blando. Se deja escribir y, si se pasa, el error bloquea Publicar. */
export const NOTE_LIMIT = 200;

/** La cantidad debe ser un número mayor que cero (acepta coma decimal). */
function cantidadPositiva(control: AbstractControl): ValidationErrors | null {
  const v = String(control.value ?? '');
  if (!v) return null;
  return parseFloat(v.replace(',', '.')) > 0 ? null : { noPositiva: true };
}

/** La fecha de recojo no puede ser anterior a hoy. */
function fechaDesdeHoy(control: AbstractControl): ValidationErrors | null {
  const d = control.value as Date | null;
  if (!d) return null;
  return isoDate(d) >= todayDate() ? null : { pasada: true };
}

/** Sugerencia de material a partir de la nota o de la foto. */
class Sugerencia {
  key: string;
  mat: string;
  /** Nombre del material ya traducido. */
  label: string;
  confidence: number;
  /** Clave de la fuente (la nota / la foto). */
  source: string;
}

/** Pantalla Publicar del generador: formulario reactivo con Angular Material. */
@Component({
  selector: 'app-publicar-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    ReactiveFormsModule, MatFormField, MatInput, MatPrefix, MatSuffix, MatSelect, MatOption,
    MatDatepicker, MatDatepickerInput, MatDatepickerToggle, MatButton, VistaPreviaAnuncioComponent, TranslatePipe,
  ],
  providers: [provideNativeDateAdapter()],
  templateUrl: './publicar-component.html',
  styleUrl: './publicar-component.css',
})
export class PublicarComponent implements OnInit, OnDestroy {
  fb: FormBuilder = inject(FormBuilder);
  router: Router = inject(Router);
  publicacionService: PublicacionService = inject(PublicacionService);
  categoriaService: CategoriaMaterialService = inject(CategoriaMaterialService);
  perfilService: PerfilService = inject(PerfilService);
  loginService: LoginService = inject(LoginService);
  idiomaService: IdiomaService = inject(IdiomaService);
  translate: TranslateService = inject(TranslateService);
  dateAdapter: DateAdapter<Date> = inject(DateAdapter);

  form: FormGroup;
  readonly noteLimit = NOTE_LIMIT;
  readonly minDate = new Date();
  readonly slotOptions = SLOT_OPTIONS;
  readonly districtOptions = Object.keys(DISTRICTS);
  readonly payOptions = PAY_OPTIONS;
  readonly cantidadesRapidas = [5, 10, 25];

  categorias: CategoriaMaterialDTO[] = [];
  /** El backend modela una publicación = un único material. */
  materials: Record<string, boolean> = { carton: true };
  /** Opción de pago: sin_pago, yape o efectivo. */
  pay = 'sin_pago';
  photo = '';
  photoName = '';
  errores: Record<string, string> = {};
  publishing = false;
  draftNotice = '';
  dismissedSuggestion = '';
  nombre = '';
  /** Última clasificación de Gemini para la nota o la foto (null si no hay coincidencia). */
  private clasificacion: Sugerencia | null = null;
  private photoFile: File | null = null;
  private readonly clasificar$ = new Subject<void>();

  // Material marca el campo en rojo cuando hay error de validación.
  readonly qtyMatcher: ErrorStateMatcher = { isErrorState: () => !!this.errores['qty'] };
  readonly dateMatcher: ErrorStateMatcher = { isErrorState: () => !!this.errores['date'] };
  readonly addressMatcher: ErrorStateMatcher = { isErrorState: () => !!this.errores['address'] };
  readonly amountMatcher: ErrorStateMatcher = { isErrorState: () => !!this.errores['amount'] };

  private suscripcion: Subscription;
  private readonly t = (clave: string, params?: Record<string, unknown>): string => this.translate.instant(clave, params);

  constructor() {
    this.form = this.fb.group({
      qty: ['', [Validators.required, cantidadPositiva]],
      date: [null, [Validators.required, fechaDesdeHoy]],
      slot: [TIME_SLOTS[0], Validators.required],
      address: ['', Validators.required],
      district: ['San Isidro'],
      amount: [''],
      note: ['', Validators.maxLength(NOTE_LIMIT)],
    });
  }

  ngOnInit(): void {
    this.categoriaService.list().subscribe({
      next: (data) => (this.categorias = data),
      error: (err) => (this.errores = { ...this.errores, form: errorMessage(err) }),
    });
    this.suscripcion = this.perfilService.getPerfilCambio().subscribe((p) => (this.nombre = p.nombreCompleto));
    // Clasifica con Gemini cuando el generador deja de escribir (no en cada tecla).
    this.suscripcion.add(
      this.clasificar$
        .pipe(debounceTime(700), switchMap(() => this.clasificarEntrada()))
        .subscribe((s) => (this.clasificacion = s)),
    );
    this.suscripcion.add(this.form.get('note')?.valueChanges.subscribe(() => this.clasificar$.next()));
    // El calendario muestra meses y días en el idioma activo.
    this.dateAdapter.setLocale(this.idiomaService.idioma);
    this.suscripcion.add(this.idiomaService.getIdiomaCambio().subscribe((lang) => this.dateAdapter.setLocale(lang)));
    this.perfilService.actualizarPerfil();
    this.restoreDraft();
  }

  ngOnDestroy(): void {
    this.suscripcion?.unsubscribe();
  }

  // ---- Campos
  limpiarError(campo: string): void {
    this.errores = { ...this.errores, [campo]: '' };
  }

  /** Deja solo dígitos, punto y coma (cantidad y monto). */
  soloNumero(campo: 'qty' | 'amount', event: Event): void {
    const valor = (event.target as HTMLInputElement).value;
    this.form.get(campo)?.setValue(valor.replace(/[^\d.,]/g, '').slice(0, 8));
    this.limpiarError(campo);
  }

  setQty(n: number): void {
    this.form.get('qty')?.setValue(String(n));
  }

  toggleMat(k: string): void {
    this.materials = this.materials[k] ? {} : { [k]: true };
    this.limpiarError('mats');
  }

  selectPay(o: string): void {
    this.pay = o;
    this.limpiarError('amount');
  }

  onPhoto(event: Event): void {
    readFile(event.target as HTMLInputElement, (name, url, file) => {
      this.photo = url;
      this.photoName = name;
      this.photoFile = file;
      this.dismissedSuggestion = '';
      this.clasificar$.next();
    });
  }

  removePhoto(): void {
    this.photo = '';
    this.photoName = '';
    this.photoFile = null;
    this.clasificar$.next();
  }

  // ---- Valores derivados
  private pickedMats(): string[] {
    return MAT_ORDER.filter((k) => this.materials[k]);
  }

  nota(): string {
    return String(this.form.value.note ?? '');
  }

  noteOver(): boolean {
    return this.nota().length > NOTE_LIMIT;
  }

  previewKg(): string {
    return (this.form.value.qty || '—') + ' kg';
  }
  previewMatLabel(): string {
    const picked = this.pickedMats();
    return picked.length ? picked.map((k) => this.t(MATERIALS[k].label)).join(', ') : this.t('publicar.seleccionaMaterial');
  }
  previewIcon(): string {
    return this.pickedMats()[0] ?? 'carton';
  }
  previewColor(): string {
    const k = this.pickedMats()[0];
    return k ? MATERIALS[k].color : '#eceee7';
  }
  previewIconFg(): string {
    const k = this.pickedMats()[0];
    return k ? MATERIALS[k].fg : '#a8b2a2';
  }
  previewWindow(): string {
    const fecha = this.form.value.date as Date | null;
    const franja = SLOT_LABELS[this.form.value.slot];
    return fecha ? (fechaCorta(fecha) + ' · ' + (franja ? this.t(franja) : '')).toUpperCase() : this.t('publicar.sinHorario');
  }
  /** Etiqueta del pago para la vista previa (en mayúsculas). */
  pagoPreview(): string {
    const opcion = this.payOptions.find((o) => o.value === this.pay);
    return opcion ? this.t(opcion.label).toUpperCase() : '';
  }
  /** Clave de la pista junto al botón Publicar. */
  publishHint(): string {
    return this.pickedMats().length ? 'publicar.pistaVisible' : 'publicar.pistaElige';
  }

  matChips(): { key: string; label: string; active: boolean }[] {
    return MAT_ORDER.map((k) => ({ key: k, label: MATERIALS[k].label, active: !!this.materials[k] }));
  }

  /** Sugerencia de Gemini para la nota o la foto, salvo que el material ya esté elegido o se haya rechazado. */
  sugerencia(): Sugerencia | null {
    const s = this.clasificacion;
    if (!s || this.materials[s.mat] || this.dismissedSuggestion === s.key) return null;
    return s;
  }

  /** Llama a POST /materials/classify. Si falla o no hay coincidencia, no sugiere nada y no bloquea publicar. */
  private clasificarEntrada() {
    const texto = this.nota().trim();
    if (!texto && !this.photoFile) return of(null);
    return this.categoriaService.clasificar(texto, this.photoFile).pipe(
      map((r) => this.aSugerencia(r)),
      catchError(() => of(null)),
    );
  }

  /** Traduce la categoría del backend al material del formulario. Solo acepta categorías del catálogo conocido. */
  private aSugerencia(r: ClasificacionMaterialDTO): Sugerencia | null {
    if (r.categoriaMaterialId == null || r.confianza == null) return null;
    const categoria = this.categorias.find((c) => c.id === r.categoriaMaterialId);
    if (!categoria) return null;
    const mat = matKey(categoria.nombre);
    if (!MATERIALS[mat]) return null;
    const origen = this.photoFile ? 'foto' : 'nota';
    return {
      key: mat + ':' + origen, mat, label: this.t(MATERIALS[mat].label),
      confidence: Math.round(r.confianza * 100), source: 'publicar.sugerencia.' + origen,
    };
  }

  applySuggestion(s: Sugerencia): void {
    this.materials = { [s.mat]: true };
    this.limpiarError('mats');
  }

  dismissSuggestion(s: Sugerencia): void {
    this.dismissedSuggestion = s.key;
  }

  // ---- Publicar
  /** Valida y publica (POST /publications). */
  publishAd(): void {
    if (this.publishing) return;
    const errores: Record<string, string> = {};
    const v = this.form.value;
    const qty = this.form.get('qty')!;
    const mat = MAT_ORDER.find((k) => this.materials[k]);
    const category = this.categorias.find((c) => matKey(c.nombre) === mat);
    const paid = this.pay !== 'sin_pago';
    const amount = parseFloat(String(v.amount || '').replace(',', '.'));
    if (qty.hasError('required')) errores['qty'] = this.t('publicar.errores.cantidad');
    else if (qty.hasError('noPositiva')) errores['qty'] = this.t('publicar.errores.cantidadPositiva');
    if (!mat) errores['mats'] = this.t('publicar.errores.material');
    else if (!category) errores['mats'] = this.t('publicar.errores.materialNoDisponible');
    if (this.form.get('date')!.invalid) errores['date'] = this.t('publicar.errores.fecha');
    if (this.form.get('address')!.invalid || !String(v.address).trim()) errores['address'] = this.t('publicar.errores.direccion');
    if (paid && !(amount > 0)) errores['amount'] = this.t('publicar.errores.monto');
    if (this.form.get('note')!.hasError('maxlength')) errores['note'] = this.t('publicar.errores.nota', { n: NOTE_LIMIT });
    if (Object.keys(errores).length) {
      this.errores = errores;
      return;
    }
    const coords = DISTRICTS[v.district] ?? DISTRICTS['San Isidro'];
    const publicacion: CrearPublicacionDTO = {
      categoriaMaterialId: category!.id,
      cantidad: parseFloat(String(v.qty).replace(',', '.')),
      unidadMedida: 'kg',
      descripcion: this.nota().trim().slice(0, NOTE_LIMIT),
      direccion: String(v.address).trim(),
      distrito: v.district,
      latitud: coords.lat,
      longitud: coords.lng,
      fechaDisponibilidad: isoDate(v.date),
      franjaHoraria: v.slot,
      montoPago: paid ? amount : null,
      metodoPago: paid ? this.pay : null,
    };
    this.publishing = true;
    const foto = this.photoFile;
    this.publicacionService.insert(publicacion).pipe(
      // Con foto: se sube a la publicación recién creada (POST /publications/{id}/photo, 05-EP1).
      // Si solo falla la foto, el anuncio queda publicado y la pantalla de anuncios lo avisa.
      switchMap((creada): Observable<unknown> => (foto
        ? this.publicacionService.subirFoto(creada.id, foto).pipe(catchError(() => {
          this.publicacionService.aviso = 'publicar.fotoNoSubida';
          return of(null);
        }))
        : of(null))),
    ).subscribe({
      next: () => {
        this.publishing = false;
        this.errores = {};
        this.form.reset({ qty: '', date: null, slot: TIME_SLOTS[0], address: '', district: 'San Isidro', amount: '', note: '' });
        this.materials = { carton: true };
        this.pay = 'sin_pago';
        this.removePhoto();
        this.dismissedSuggestion = '';
        try { localStorage.removeItem(this.draftKey()); } catch { /* sin storage */ }
        this.publicacionService.actualizarLista();
        this.router.navigate(['/app', 'publicaciones']);
      },
      error: (e) => {
        this.publishing = false;
        this.errores = { form: errorMessage(e) };
      },
    });
  }

  // ---- Borrador (solo en este navegador)
  private draftKey(): string {
    return 'qhurinet.draft.' + (this.loginService.getUser()?.id ?? 'x');
  }

  saveDraft(): void {
    const v = this.form.value;
    const draft = {
      m: this.materials, qty: v.qty, date: v.date ? isoDate(v.date) : '', slot: v.slot, address: v.address,
      district: v.district, pay: this.pay, amount: v.amount, note: v.note,
    };
    try {
      localStorage.setItem(this.draftKey(), JSON.stringify(draft));
      this.draftNotice = this.t('publicar.borradorGuardado');
    } catch {
      this.draftNotice = this.t('publicar.borradorError');
    }
  }

  private restoreDraft(): void {
    try {
      const raw = localStorage.getItem(this.draftKey());
      if (!raw) return;
      const d = JSON.parse(raw);
      this.materials = d.m ?? { carton: true };
      // Borradores antiguos guardaban la etiqueta («Sin pago», «Yape»): se pasa al valor.
      const pago = String(d.pay ?? 'sin_pago').toLowerCase().replace(' ', '_');
      this.pay = this.payOptions.some((o) => o.value === pago) ? pago : 'sin_pago';
      this.form.patchValue({
        qty: d.qty ?? '', date: d.date ? new Date(d.date + 'T00:00:00') : null, slot: d.slot ?? TIME_SLOTS[0],
        address: d.address ?? '', district: d.district ?? 'San Isidro', amount: d.amount ?? '', note: d.note ?? '',
      });
    } catch {
      /* borrador ilegible: se ignora */
    }
  }
}

import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatButton } from '@angular/material/button';
import { MatFormField } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ACCOUNT_TYPE_LIST, ACCOUNT_TYPES, AccountType, AuthMode, homeFor } from '../../model/account';
import { AuthRequestDTO, RegistrarUsuarioDTO } from '../../model/usuario';
import { LoginService } from '../../services/login-service';
import { errorMessage } from '../../core/http-error';
import { urlTerminos } from '../../core/enlaces';
import { IdiomaService } from '../../services/idioma-service';

/** Correo con dominio (alineado con el backend). */
export function correoValido(control: AbstractControl): ValidationErrors | null {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(control.value ?? '').trim()) ? null : { correo: true };
}

/** Teléfono peruano de 9 dígitos (acepta +51 y espacios). */
export function telefonoValido(control: AbstractControl): ValidationErrors | null {
  return /^\d{9}$/.test(String(control.value ?? '').replace(/^\+?51/, '').replace(/\D/g, '')) ? null : { telefono: true };
}

/** Nombre y al menos un apellido. */
export function nombreCompleto(control: AbstractControl): ValidationErrors | null {
  return String(control.value ?? '').trim().split(/\s+/).length >= 2 ? null : { nombre: true };
}

/**
 * Tarjeta de acceso con Angular Material y formulario reactivo. Un solo componente para
 * login y registro: el modo llega por `data: { mode }` de la ruta. El tipo de cuenta solo
 * se pide al registrarse, porque al iniciar sesión el rol lo dicta el servidor.
 */
@Component({
  selector: 'app-acceso-component',
  // Angular 22 usa OnPush por defecto; Eager revisa el componente en cada ciclo, como en la referencia (Angular 20).
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ReactiveFormsModule, MatFormField, MatInput, MatButton, MatProgressSpinner, TranslatePipe],
  templateUrl: './acceso-component.html',
  styleUrl: './acceso-component.css',
})
export class AccesoComponent implements OnInit {
  fb: FormBuilder = inject(FormBuilder);
  router: Router = inject(Router);
  route: ActivatedRoute = inject(ActivatedRoute);
  loginService: LoginService = inject(LoginService);
  translate: TranslateService = inject(TranslateService);
  idiomaService: IdiomaService = inject(IdiomaService);

  mode: AuthMode = 'login';
  form: FormGroup;
  cuenta: AccountType | '' = '';
  readonly cuentas = ACCOUNT_TYPE_LIST;
  /** Claves de los mensajes de validación, visibles después de intentar enviar. */
  errores: Record<string, string> = {};
  /** Error del servidor ya traducido. */
  errorServidor = '';
  /** Clave del aviso (cuenta creada, sesión vencida). */
  aviso = '';
  cargando = false;

  // Material marca el campo en rojo cuando tiene un mensaje de error.
  readonly nameMatcher: ErrorStateMatcher = { isErrorState: () => !!this.errores['name'] };
  readonly emailMatcher: ErrorStateMatcher = { isErrorState: () => !!this.errores['email'] };
  readonly phoneMatcher: ErrorStateMatcher = { isErrorState: () => !!this.errores['phone'] };
  readonly passwordMatcher: ErrorStateMatcher = { isErrorState: () => !!this.errores['password'] };

  ngOnInit(): void {
    this.mode = this.route.snapshot.data['mode'] === 'register' ? 'register' : 'login';
    const registro = this.mode === 'register';
    this.form = this.fb.group({
      name: ['', registro ? [Validators.required, nombreCompleto] : []],
      email: ['', [Validators.required, correoValido]],
      phone: ['', registro ? [Validators.required, telefonoValido] : []],
      password: ['', [Validators.required, Validators.minLength(8)]],
      // Solo en el registro: aceptar los Términos y Condiciones es obligatorio (validación del front).
      terminos: [false, registro ? [Validators.requiredTrue] : []],
    });
    const cuenta = this.route.snapshot.queryParamMap.get('account');
    if (cuenta && cuenta in ACCOUNT_TYPES) this.cuenta = cuenta as AccountType;
    // Aviso pendiente (cuenta creada o sesión vencida).
    this.aviso = this.loginService.aviso;
    this.loginService.aviso = '';
  }

  esRegistro(): boolean {
    return this.mode === 'register';
  }
  encabezado(): string {
    return this.esRegistro() ? 'acceso.encabezadoRegistro' : 'acceso.encabezadoLogin';
  }
  titulo(): string {
    return this.esRegistro() ? 'acceso.tituloRegistro' : 'acceso.tituloLogin';
  }
  subtitulo(): string {
    return this.esRegistro() ? 'acceso.subtituloRegistro' : 'acceso.subtituloLogin';
  }
  textoBoton(): string {
    return this.esRegistro() ? 'acceso.botonRegistro' : 'acceso.botonLogin';
  }

  elegirCuenta(tipo: AccountType): void {
    this.cuenta = tipo;
    this.limpiarError('account');
  }

  limpiarError(campo: string): void {
    this.errores = { ...this.errores, [campo]: '' };
    this.errorServidor = '';
  }

  /** Traduce los errores de los Validators a las claves de los mensajes que ve el usuario. */
  private validar(): Record<string, string> {
    const registro = this.esRegistro();
    const errores: Record<string, string> = {};
    if (registro && this.form.get('name')!.invalid) errores['name'] = 'acceso.errores.nombre';
    if (this.form.get('email')!.invalid) errores['email'] = 'acceso.errores.correo';
    if (registro && this.form.get('phone')!.invalid) errores['phone'] = 'acceso.errores.telefono';
    if (this.form.get('password')!.invalid) {
      errores['password'] = registro ? 'acceso.errores.contrasenaRegistro' : 'acceso.errores.contrasenaLogin';
    }
    if (registro && !this.cuenta) errores['account'] = 'acceso.errores.cuenta';
    if (registro && this.form.get('terminos')!.invalid) errores['terminos'] = 'acceso.errores.terminos';
    return errores;
  }

  onSubmit(): void {
    if (this.cargando) return;
    const errores = this.validar();
    if (Object.keys(errores).length) {
      this.errores = errores;
      this.form.markAllAsTouched();
      return;
    }
    this.errorServidor = '';
    this.cargando = true;
    if (this.esRegistro()) {
      this.registrar();
    } else {
      this.entrar();
    }
  }

  private entrar(): void {
    const request: AuthRequestDTO = new AuthRequestDTO();
    request.email = String(this.form.value.email).trim().toLowerCase();
    request.password = this.form.value.password;
    this.loginService.login(request).subscribe({
      next: (rol) => {
        this.cargando = false;
        this.router.navigate(['/app', homeFor(rol)]);
      },
      error: (err) => {
        this.cargando = false;
        this.errorServidor = err?.status === 401 ? this.translate.instant('acceso.errores.credenciales') : errorMessage(err);
      },
    });
  }

  private registrar(): void {
    const v = this.form.value;
    const dto: RegistrarUsuarioDTO = {
      nombreCompleto: String(v.name).trim(),
      email: String(v.email).trim().toLowerCase(),
      password: v.password,
      telefono: String(v.phone).replace(/\s/g, ''),
      rolId: ACCOUNT_TYPES[this.cuenta as AccountType].rolId,
    };
    this.loginService.register(dto).subscribe({
      next: () => {
        this.cargando = false;
        this.loginService.aviso = 'acceso.avisos.cuentaCreada';
        this.router.navigate(['/login']);
      },
      error: (err) => {
        this.cargando = false;
        this.errorServidor = errorMessage(err);
      },
    });
  }

  /** Términos y Condiciones de la landing en el idioma activo. */
  terminos(): string {
    return urlTerminos(this.idiomaService.idioma);
  }

  cambiarA(path: 'login' | 'registro'): void {
    this.router.navigate(['/' + path]);
  }
}

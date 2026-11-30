import { Routes } from '@angular/router';
import { AuthGuard } from './guards/auth-guard';
import { RolGuard } from './guards/rol-guard';
import { ConsolaComponent } from './componente/consola-component/consola-component';

// AuthGuard protege toda la consola (/app); RolGuard deja pasar solo al rol de `data.rol`.
// Todas las pantallas se cargan de forma diferida (loadComponent), también el acceso: así
// Angular Material no entra al bundle inicial y el build respeta el presupuesto de angular.json.
// `data.titulo` es la clave del diccionario con el título de la pestaña (TituloStrategy).
export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  {
    path: '',
    loadComponent: () => import('./componente/acceso-layout-component/acceso-layout-component').then((m) => m.AccesoLayoutComponent),
    children: [
      { path: 'login', loadComponent: () => import('./componente/acceso-component/acceso-component').then((m) => m.AccesoComponent), data: { mode: 'login', titulo: 'titulos.login' } },
      { path: 'registro', loadComponent: () => import('./componente/acceso-component/acceso-component').then((m) => m.AccesoComponent), data: { mode: 'register', titulo: 'titulos.registro' } },
    ],
  },
  { path: 'verify-email', loadComponent: () => import('./componente/verificar-correo-component/verificar-correo-component').then((m) => m.VerificarCorreoComponent), data: { titulo: 'titulos.verificarCorreo' } },
  {
    path: 'app',
    component: ConsolaComponent,
    canActivate: [AuthGuard],
    children: [
      { path: '', redirectTo: 'mapa', pathMatch: 'full' },
      { path: 'mapa', loadComponent: () => import('./componente/mapa-component/mapa-component').then((m) => m.MapaComponent), canActivate: [RolGuard], data: { tab: 'mapa', rol: 'reciclador', titulo: 'titulos.mapa' } },
      { path: 'recojos', loadComponent: () => import('./componente/recojos-component/recojos-component').then((m) => m.RecojosComponent), canActivate: [RolGuard], data: { tab: 'recojos', rol: 'reciclador', titulo: 'titulos.recojos' } },
      { path: 'publicar', loadComponent: () => import('./componente/publicar-component/publicar-component').then((m) => m.PublicarComponent), canActivate: [RolGuard], data: { tab: 'publicar', rol: 'generador', titulo: 'titulos.publicar' } },
      { path: 'publicaciones', loadComponent: () => import('./componente/publicaciones-component/publicaciones-component').then((m) => m.PublicacionesComponent), canActivate: [RolGuard], data: { tab: 'publicaciones', rol: 'generador', titulo: 'titulos.publicaciones' } },
      { path: 'chats', loadComponent: () => import('./componente/chats-component/chats-component').then((m) => m.ChatsComponent), data: { tab: 'chats', titulo: 'titulos.chats' } },
      { path: 'perfil', loadComponent: () => import('./componente/perfil-component/perfil-component').then((m) => m.PerfilComponent), data: { tab: 'perfil', titulo: 'titulos.perfil' } },
      { path: 'soporte', loadComponent: () => import('./componente/soporte-component/soporte-component').then((m) => m.SoporteComponent), data: { tab: 'soporte', titulo: 'titulos.soporte' } },
    ],
  },
  // Página 404 propia (antes redirigía al login sin explicar nada).
  { path: '**', loadComponent: () => import('./componente/no-encontrada-component/no-encontrada-component').then((m) => m.NoEncontradaComponent), data: { titulo: 'titulos.noEncontrada' } },
];

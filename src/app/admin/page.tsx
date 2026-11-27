import type { Metadata } from 'next';
import { AdminPanel } from './AdminPanel';

// Panel del único administrador: crea y revoca claves de lector de la zona privada.
// Login: Cognito (contraseña + TOTP) con PKCE; la sesión vive en una cookie HttpOnly de /api/admin.
export const metadata: Metadata = { title: 'anferiro · Admin', robots: { index: false, follow: false } };

export default function Admin() {
  return <AdminPanel />;
}

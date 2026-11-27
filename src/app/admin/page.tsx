import type { Metadata } from 'next';
import { AdminPanel } from './AdminPanel';

// Panel del único administrador: crea y revoca claves de lector de la zona privada.
// Login: Cognito (contraseña + TOTP) a través de /api/admin/auth; la sesión vive en una cookie HttpOnly.
export const metadata: Metadata = { title: 'anferiro · Admin', robots: { index: false, follow: false } };

export default function Admin() {
  return <AdminPanel />;
}

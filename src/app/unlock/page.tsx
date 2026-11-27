import type { Metadata } from 'next';
import { UnlockForm } from './UnlockForm';

// CloudFront sirve esta página (con 403) en lugar de /private/* cuando no hay sesión válida.
// Patrón: RootSignIn del design system anferiro, adaptado a una clave de invitación.
export const metadata: Metadata = { title: 'anferiro · Private article', robots: { index: false, follow: false } };

export default function Unlock() {
  return <UnlockForm />;
}

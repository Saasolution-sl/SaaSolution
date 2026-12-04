import type { Lang } from './routes.ts';
import { localized } from './localize.ts';
import { statusLabels, type L } from './types.ts';

const labels: Record<string, L> = {
  ...statusLabels,
  draft: { en: 'Draft', es: 'Borrador' },
  submitted: { en: 'Submitted', es: 'Enviada' },
  in_review: { en: 'Under review', es: 'En revisión' },
  changes_requested: { en: 'Changes requested', es: 'Cambios solicitados' },
  rejected: { en: 'Rejected', es: 'Rechazada' },
  approved: { en: 'Approved', es: 'Aprobada' },
  quoted: { en: 'Quoted', es: 'Presupuestada' },
  accepted: { en: 'Accepted', es: 'Aceptada' },
  scheduled: { en: 'Scheduled', es: 'Programada' },
  active: { en: 'Active', es: 'Activa' },
  paused: { en: 'Paused', es: 'En pausa' },
  suspended: { en: 'Suspended', es: 'Suspendida' },
  expired: { en: 'Expired', es: 'Caducada' },
  cancelled: { en: 'Cancelled', es: 'Cancelada' },
  sent: { en: 'Sent', es: 'Enviada' },
  declined: { en: 'Declined', es: 'Rechazada' },
  held: { en: 'Reserved', es: 'Reservada' },
  pending: { en: 'Pending', es: 'Pendiente' },
  confirmed: { en: 'Confirmed', es: 'Confirmada' },
  failed: { en: 'Failed', es: 'Fallida' },
  exception: { en: 'Needs attention', es: 'Requiere atención' },
  refunded: { en: 'Refunded', es: 'Reembolsada' },
  disputed: { en: 'Disputed', es: 'En disputa' },
  issued: { en: 'Issued', es: 'Emitida' },
  paid: { en: 'Paid', es: 'Pagada' },
  void: { en: 'Void', es: 'Anulada' },
};

export function statusCopy(status: string, lang: Lang) {
  return Object.hasOwn(labels, status) ? localized(labels[status], lang) : status;
}

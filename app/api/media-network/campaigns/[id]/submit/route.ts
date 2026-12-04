import { mailerReady, sendMail, staffInbox } from '@/lib/media-network/mailer';
import { fieldErrors } from '@/lib/media-network/schemas';
import { authDraft, submitCampaign } from '@/lib/media-network/service';
import { read, transaction } from '@/lib/media-network/store';
import { candidates,marketplaceEnabled } from '@/lib/media-network/marketplace';
import { draftTokenOf, emailEscape, fail, guard, json, killed } from '@/lib/media-network/http';

export const runtime = 'nodejs';

/**
 * Submits a verified draft for HUMAN review. Never publishes or books anything: the result is a booking request
 * (priced inventory exists) or a quotation request (no onboarded inventory / no rate card).
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = guard(request, { bucket: 'mn-submit', limit: 8 }) ?? killed();
  if (blocked) return blocked;
  const { id } = await params;
  const result = await transaction((tx) => {
    const c = authDraft(tx, id, draftTokenOf(request));
    return c ? submitCampaign(tx, c, fieldErrors) : null;
  });
  if (!result) return fail('notFound', 404);
  if (!result.ok) return fail(result.error, result.error === 'validation' ? 400 : 409, result.fields ? { fields: result.fields } : {});

  if (marketplaceEnabled() && !result.manualReview) {
    const selfService=await read(tx=>{
      const c=tx.get('campaigns',id)!;
      return !c.data.destinationUrl && candidates(tx,c).some(option=>{
        const tariff=tx.get('placements',option.id)?.marketplaceTariff;
        return c.creativeIds.length>0 && c.creativeIds.every(id=>{
          const media=tx.get('creatives',id);
          return media?.scan==='clean' && media.review!=='rejected' && tariff?.approvedImages.includes(media.sha256);
        });
      });
    });
    if(selfService) return json({...result,selfService:true});
  }
  // Notify staff and acknowledge the advertiser. Failure here never loses the submission (it is stored).
  let notified = true;
  try {
    if (!mailerReady()) throw new Error('mail');
    const c = await transaction((tx) => tx.get('campaigns', id)!);
    const d = c.data;
    await sendMail({
      to: staffInbox(),
      subject: `[Media Network] ${result.kind === 'quotation_request' ? 'Quotation' : 'Booking'} request ${result.reference} — ${emailEscape(d.company?.name ?? '')}`,
      text: `Reference: ${result.reference}\nCampaign id: ${id}\nKind: ${result.kind}\nManual compliance review: ${result.manualReview ? 'YES' : 'no'}\nChannels: ${(d.channels ?? []).join(', ')}\nWhy quotation: ${result.reasons.join(' | ') || '—'}\n\nReview it in the Media Network admin console.`,
    });
    await sendMail({
      to: c.resumeEmail,
      subject: `We received your campaign request ${result.reference}`,
      text: `Hello ${emailEscape(d.contact?.name ?? '')},\n\nWe received your campaign request (reference ${result.reference}). It has not been published or booked. Our team will review it and your creatives and reply with ${result.kind === 'quotation_request' ? 'a quotation' : 'confirmation of availability and a quotation'}.\n\nSaaSolutions SL, Ceuta, Spain`,
    });
  } catch { notified = false; }
  return json({ reference: result.reference, kind: result.kind, reasons: result.reasons, manualReview: result.manualReview, notified });
}

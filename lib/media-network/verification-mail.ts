import type { Lang } from './routes.ts';

const messages = {
  en: ['Your sign-in code', 'Your verification code', 'This code expires in 15 minutes. If you did not request it, ignore this email.'],
  es: ['Su código de acceso', 'Su código de verificación', 'Este código caduca en 15 minutos. Si no lo ha solicitado, ignore este correo.'],
  nl: ['Uw inlogcode', 'Uw verificatiecode', 'Deze code verloopt na 15 minuten. Heeft u de code niet aangevraagd? Dan kunt u deze e-mail negeren.'],
  ar: ['رمز تسجيل الدخول', 'رمز التحقق', 'تنتهي صلاحية هذا الرمز بعد 15 دقيقة. إذا لم تطلبه، فتجاهل هذه الرسالة.'],
  pt: ['O seu código de acesso', 'O seu código de verificação', 'Este código expira em 15 minutos. Se não o solicitou, ignore esta mensagem.'],
  fr: ['Votre code de connexion', 'Votre code de vérification', 'Ce code expire dans 15 minutes. Si vous ne l’avez pas demandé, ignorez ce message.'],
  de: ['Ihr Anmeldecode', 'Ihr Bestätigungscode', 'Dieser Code ist 15 Minuten gültig. Falls Sie ihn nicht angefordert haben, ignorieren Sie diese E-Mail.'],
} as const;

export function verificationMail(lang: Lang, code: string, purpose: 'sign-in' | 'verification') {
  const [login, verify, instructions] = messages[lang];
  const heading = purpose === 'sign-in' ? login : verify;
  return {subject: heading + ' — SaaSolution Media Network', text: heading + ': ' + code + '\n\n' + instructions + '\n\nSaaSolutions SL, Ceuta'};
}

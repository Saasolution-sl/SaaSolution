import { localized } from './localize';
import type { Lang } from './routes';

const D = (en: string, es: string) => ({en, es});
const labels = {
  title: D('Customer portal', 'Portal de clientes'),
  resume: D('Resume draft', 'Reanudar borrador'),
  email: D('Email', 'Correo electrónico'), sendCode: D('Send code', 'Enviar código'), code: D('6-digit code', 'Código de 6 dígitos'), signIn: D('Sign in', 'Acceder'),
  codeSent: D('If that address has an account, a code is on its way. It expires in 15 minutes.', 'Si esa dirección tiene cuenta, le llegará un código. Caduca en 15 minutos.'),
  badCode: D('That code is not right or has expired.', 'Ese código no es correcto o ha caducado.'), tooMany: D('Too many attempts. Please wait a few minutes.', 'Demasiados intentos. Espere unos minutos.'),
  generic: D('Something went wrong. Please try again.', 'Algo ha salido mal. Inténtelo de nuevo.'),
};
const guidance = {
  en: { intro: 'Enter your account email to receive a one-time sign-in code.', verify: 'Check your email', change: 'Use a different email' },
  es: { intro: 'Introduce el correo de tu cuenta para recibir un código de acceso de un solo uso.', verify: 'Revisa tu correo', change: 'Usar otro correo' },
  nl: { intro: 'Vul het e-mailadres van je account in om een eenmalige inlogcode te ontvangen.', verify: 'Controleer je e-mail', change: 'Een ander e-mailadres gebruiken' },
  ar: { intro: 'أدخل البريد الإلكتروني لحسابك لتلقي رمز تسجيل دخول يُستخدم مرة واحدة.', verify: 'تحقّق من بريدك الإلكتروني', change: 'استخدام بريد إلكتروني آخر' },
  pt: { intro: 'Introduza o e-mail da sua conta para receber um código de acesso de utilização única.', verify: 'Verifique o seu e-mail', change: 'Usar outro e-mail' },
  fr: { intro: 'Saisissez l’adresse e-mail de votre compte pour recevoir un code de connexion à usage unique.', verify: 'Consultez votre messagerie', change: 'Utiliser une autre adresse' },
  de: { intro: 'Geben Sie die E-Mail-Adresse Ihres Kontos ein, um einen einmaligen Anmeldecode zu erhalten.', verify: 'Prüfen Sie Ihr Postfach', change: 'Andere E-Mail-Adresse verwenden' },
} satisfies Record<Lang, { intro: string; verify: string; change: string }>;

export type LoginCopy = Record<keyof typeof labels | keyof typeof guidance.en, string>;

export function portalLoginCopy(lang: Lang): LoginCopy {
  const translated = Object.fromEntries(Object.entries(labels).map(([key, label]) => [key, localized(label, lang)]));
  return { ...translated, ...guidance[lang] } as LoginCopy;
}

const signupGuidance = {
  en: ['Get started', 'Verify your email', 'Enter your email to start your request.', 'Enter the code sent to your email. It expires in 15 minutes.', 'Continue', 'Start advertising', 'Become a partner'],
  es: ['Empezar', 'Verifica tu correo', 'Introduce tu correo para iniciar tu solicitud.', 'Introduce el código enviado a tu correo. Caduca en 15 minutos.', 'Continuar', 'Empezar a anunciarse', 'Ser socio'],
  nl: ['Aan de slag', 'Verifieer je e-mail', 'Vul je e-mailadres in om je aanvraag te starten.', 'Vul de code uit je e-mail in. Deze verloopt na 15 minuten.', 'Doorgaan', 'Start met adverteren', 'Word partner'],
  de: ['Loslegen', 'E-Mail bestätigen', 'Geben Sie Ihre E-Mail-Adresse ein, um Ihre Anfrage zu starten.', 'Geben Sie den Code aus Ihrer E-Mail ein. Er läuft nach 15 Minuten ab.', 'Weiter', 'Werbung starten', 'Partner werden'],
  fr: ['Commencer', 'Vérifiez votre e-mail', 'Saisissez votre adresse e-mail pour commencer votre demande.', 'Saisissez le code reçu par e-mail. Il expire dans 15 minutes.', 'Continuer', 'Commencer à faire de la publicité', 'Devenir partenaire'],
  pt: ['Começar', 'Verifique o seu e-mail', 'Introduza o seu e-mail para iniciar o pedido.', 'Introduza o código enviado por e-mail. Expira em 15 minutos.', 'Continuar', 'Começar a anunciar', 'Tornar-se parceiro'],
  ar: ['ابدأ الآن', 'تحقّق من بريدك الإلكتروني', 'أدخل بريدك الإلكتروني لبدء طلبك.', 'أدخل الرمز المرسل إلى بريدك الإلكتروني. تنتهي صلاحيته بعد 15 دقيقة.', 'متابعة', 'ابدأ الإعلان', 'كن شريكًا'],
} satisfies Record<Lang, string[]>;
export function signupCopy(lang: Lang) {
  const [title, verify, intro, codeSent, signIn, advertise, partners] = signupGuidance[lang];
  return { ...portalLoginCopy(lang), title, verify, intro, codeSent, signIn, advertise, partners };
}

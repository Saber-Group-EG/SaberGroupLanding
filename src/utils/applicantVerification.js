import axios from 'axios';
import Swal from 'sweetalert2';
import { getApiErrorMessage } from '../api/formsApi';

const API_URL = (
  import.meta.env.VITE_FORM_URL || 'https://application-maker.onrender.com/api'
).replace(/\/+$/, '');

// Applicant verification: when the company asks for it, the applicant confirms
// their email or WhatsApp number with a code before the application is sent.
// The server hands back a token proving it; the application carries that token.

const base = () => `${API_URL}/public/applicant-verification`;

const TEXT = {
  en: {
    chooseTitle: 'Verify your contact details',
    chooseText: 'How would you like to receive your verification code?',
    email: 'Email',
    whatsapp: 'WhatsApp',
    cancel: 'Cancel',
    needContactTitle: 'Contact details needed',
    needEmail: 'Please enter your email address so we can send you a verification code.',
    needPhone: 'Please enter your phone number so we can send you a verification code on WhatsApp.',
    sending: 'Sending code…',
    codeTitle: 'Enter the verification code',
    sentToEmail: 'We sent a 6-digit code to',
    sentToWhatsApp: 'We sent a 6-digit code on WhatsApp to',
    verify: 'Verify',
    resend: 'Resend code',
    enterCode: 'Enter the 6-digit code',
    invalid: 'Invalid code',
    recent: 'A code was just sent. Please wait a moment before asking for another.',
    sendFailed: 'Could not send the code. Please try again.',
    ok: 'OK',
  },
  ar: {
    chooseTitle: 'تأكيد بيانات التواصل',
    chooseText: 'كيف تريد استلام رمز التحقق؟',
    email: 'البريد الإلكتروني',
    whatsapp: 'واتساب',
    cancel: 'إلغاء',
    needContactTitle: 'بيانات التواصل مطلوبة',
    needEmail: 'من فضلك أدخل بريدك الإلكتروني لنرسل لك رمز التحقق.',
    needPhone: 'من فضلك أدخل رقم هاتفك لنرسل لك رمز التحقق على واتساب.',
    sending: 'جارٍ إرسال الرمز…',
    codeTitle: 'أدخل رمز التحقق',
    sentToEmail: 'أرسلنا رمزًا من 6 أرقام إلى',
    sentToWhatsApp: 'أرسلنا رمزًا من 6 أرقام على واتساب إلى',
    verify: 'تحقق',
    resend: 'إعادة إرسال الرمز',
    enterCode: 'أدخل الرمز المكوّن من 6 أرقام',
    invalid: 'الرمز غير صحيح',
    recent: 'تم إرسال رمز للتو. انتظر قليلًا قبل طلب رمز آخر.',
    sendFailed: 'تعذّر إرسال الرمز. حاول مرة أخرى.',
    ok: 'حسنًا',
  },
};

// A verified contact is remembered for a while so a retry doesn't ask again.
const REMEMBER_MS = 30 * 60 * 1000;
let remembered = null; // { token, companyId, channel, target, at }

const maskEmail = (email) => email.replace(/^(.).*(@.*)$/, '$1•••$2');
const maskPhone = (phone) => `${'•'.repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}`;

const fail = (title, text, ok) =>
  Swal.fire({ icon: 'warning', title, text, confirmButtonText: ok, confirmButtonColor: '#ef4444' });

/** True when the server refused an application for lack of a verified contact. */
export const isVerificationRequiredError = (error) =>
  error?.response?.data?.code === 'VERIFICATION_REQUIRED';

/**
 * Makes sure the applicant's email or WhatsApp number is verified when the
 * company requires it.
 * Returns '' when no verification is needed, the verification token once the
 * applicant has verified, or null when they cancelled or it couldn't be done.
 *
 * `required`: the server already said verification is needed (it refused the
 * application), so never answer '' and never reuse the remembered token.
 */
export async function verifyApplicantContact(params) {
  const { companyId, email, phone, isArabic, required = false } = params;
  const s = isArabic ? TEXT.ar : TEXT.en;
  if (!companyId) return required ? null : '';
  if (required) remembered = null;

  let channels = [];
  try {
    const res = await axios.get(base(), { params: { companyId } });
    channels = res.data?.data?.channels ?? [];
  } catch {
    // Can't tell. Normally let the application go: if the company does require
    // verification the server refuses it and the form comes back here with
    // `required`, so the applicant still gets the code instead of an error.
    if (!required) return '';
  }
  if (!channels.length) {
    if (!required) return '';
    channels = ['email', 'whatsapp'];
  }

  const targetOf = (c) => (c === 'email' ? email : phone);
  const reuse = remembered;
  if (
    !required &&
    reuse &&
    reuse.companyId === companyId &&
    Date.now() - reuse.at < REMEMBER_MS &&
    channels.includes(reuse.channel) &&
    targetOf(reuse.channel) === reuse.target
  ) {
    return reuse.token;
  }

  const usable = channels.filter((c) => Boolean(targetOf(c)));
  if (!usable.length) {
    await fail(
      s.needContactTitle,
      channels.includes('email') ? s.needEmail : s.needPhone,
      s.ok
    );
    return null;
  }

  let channel = usable[0];
  if (usable.length > 1) {
    const choice = await Swal.fire({
      icon: 'question',
      title: s.chooseTitle,
      text: s.chooseText,
      showDenyButton: true,
      showCancelButton: true,
      confirmButtonText: s.email,
      denyButtonText: s.whatsapp,
      cancelButtonText: s.cancel,
      confirmButtonColor: '#2563eb',
      denyButtonColor: '#16a34a',
      allowOutsideClick: false,
    });
    if (choice.isConfirmed) channel = 'email';
    else if (choice.isDenied) channel = 'whatsapp';
    else return null;
  }

  const target = targetOf(channel);
  const contact = channel === 'email' ? { email: target } : { phone: target };

  // Returns true when a code is on its way (new or just sent).
  const sendCode = async () => {
    Swal.fire({ title: s.sending, allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    try {
      const res = await axios.post(`${base()}/request`, { companyId, channel, ...contact });
      Swal.close();
      if (res.data?.data?.sent === false) {
        await fail(s.codeTitle, s.recent, s.ok);
      }
      return true;
    } catch (error) {
      Swal.close();
      await fail(s.codeTitle, getApiErrorMessage(error, s.sendFailed), s.ok);
      return false;
    }
  };

  if (!(await sendCode())) return null;

  for (;;) {
    const result = await Swal.fire({
      title: s.codeTitle,
      text: `${channel === 'email' ? s.sentToEmail : s.sentToWhatsApp} ${
        channel === 'email' ? maskEmail(target) : maskPhone(target)
      }`,
      input: 'text',
      inputAttributes: { inputmode: 'numeric', maxlength: '6', autocomplete: 'one-time-code', dir: 'ltr' },
      showCancelButton: true,
      showDenyButton: true,
      confirmButtonText: s.verify,
      denyButtonText: s.resend,
      cancelButtonText: s.cancel,
      confirmButtonColor: '#2563eb',
      denyButtonColor: '#6b7280',
      allowOutsideClick: false,
      preConfirm: async (code) => {
        const clean = String(code || '').trim();
        if (!/^\d{6}$/.test(clean)) {
          Swal.showValidationMessage(s.enterCode);
          return false;
        }
        try {
          const res = await axios.post(`${base()}/verify`, { companyId, channel, ...contact, code: clean });
          return res.data?.data?.verificationToken;
        } catch (error) {
          Swal.showValidationMessage(getApiErrorMessage(error, s.invalid));
          return false;
        }
      },
    });

    if (result.isConfirmed && result.value) {
      remembered = { token: result.value, companyId, channel, target, at: Date.now() };
      return result.value ;
    }
    if (result.isDenied) {
      await sendCode();
      continue;
    }
    return null;
  }
}

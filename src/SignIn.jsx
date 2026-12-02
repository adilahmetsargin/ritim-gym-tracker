import React,{useState} from 'react';
import {createUserWithEmailAndPassword,GoogleAuthProvider,sendEmailVerification,sendPasswordResetEmail,signInWithEmailAndPassword,signInWithPopup,signOut} from 'firebase/auth';
import {auth} from './firebase.js';

export function SignIn({t,user,onVerified}) {
  const [mode,setMode]=useState('signin');
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState('');
  const [error,setError]=useState('');
  async function run(action) {
    setBusy(true);
    setNote('');
    setError('');
    try { await action(); }
    catch (failure) {
      const messages = {
        'auth/invalid-credential':'E-posta veya şifreyi kontrol et.|Check your email or password.',
        'auth/weak-password':'Daha güçlü bir şifre kullan.|Choose a stronger password.',
        'auth/email-already-in-use':'Bu e-posta zaten kayıtlı. Giriş yap veya şifreni sıfırla.|This email is already registered. Sign in or reset your password.',
        'auth/account-exists-with-different-credential':'Bu e-posta için daha önce kullandığın yöntemle giriş yap.|Sign in using the method you previously used for this email.',
        'auth/unauthorized-domain':'Bu adres Firebase girişine yetkili değil.|This domain is not authorized for Firebase sign-in.',
        'auth/operation-not-allowed':'Bu giriş yöntemi Firebase projesinde kapalı.|This sign-in method is disabled in Firebase.',
        'auth/popup-blocked':'Google giriş penceresine izin ver ve tekrar dene.|Allow the Google sign-in window and try again.',
      };
      setError(t(messages[failure.code] || 'İşlem tamamlanamadı. Tekrar dene.|Could not finish. Please try again.'));
    } finally {setBusy(false);}
  }
  function submit(event) {
    event.preventDefault();
    const fields=new FormData(event.currentTarget);
    const email=String(fields.get('email')).trim();
    const password=String(fields.get('password') || '');
    run(async()=>{
      if (mode==='reset') {
        await sendPasswordResetEmail(auth,email);
        setNote(t('Hesap varsa şifre sıfırlama e-postası gönderildi.|If an account exists, a password reset email was sent.'));
      } else if (mode==='register') {
        const result=await createUserWithEmailAndPassword(auth,email,password);
        await sendEmailVerification(result.user);
      } else {
        await signInWithEmailAndPassword(auth,email,password);
      }
    });
  }
  if(user) return <section className="setup"><h1>{t('E-postanı doğrula|Verify your email')}</h1>
    <p className="muted">{t('Gelen kutundaki doğrulama bağlantısını aç.|Open the verification link in your inbox.')} {user.email}</p>
    <div className="panel auth-actions">
      <button className="primary" disabled={busy} onClick={()=>run(async()=>{
        await user.reload();
        if(user.emailVerified) {await user.getIdToken(true); onVerified();}
        else setNote(t('Doğrulama henüz tamamlanmadı.|Email verification is still pending.'));
      })}>{t('E-postamı doğruladım|I verified my email')}</button>
      <button className="plain" disabled={busy} onClick={()=>run(async()=>{await sendEmailVerification(user);setNote(t('E-posta gönderildi.|Email sent.'));})}>{t('Doğrulama e-postasını gönder|Send verification email')}</button>
      <button className="plain" disabled={busy} onClick={()=>run(()=>signOut(auth))}>{t('Çıkış yap|Sign out')}</button>
      {note && <p role="status">{note}</p>}{error && <p className="error" role="alert">{error}</p>}
    </div>
  </section>;
  const titles={signin:'Ritim’e giriş yap|Sign in to Ritim',register:'Ritim hesabını aç|Create a Ritim account',reset:'Şifreni sıfırla|Reset your password'};
  return <section className="setup"><h1>{t(titles[mode])}</h1>
    <form className="panel setup-form" onSubmit={submit}>
      <label>{t('E-posta|Email')}<input type="email" name="email" autoComplete="email" required/></label>
      {mode!=='reset' && <label>{t('Şifre|Password')}<input type="password" name="password" autoComplete={mode==='signin'?'current-password':'new-password'} required minLength={mode==='register'?6:undefined}/></label>}
      <button className="primary" disabled={busy}>{t({signin:'Giriş yap|Sign in',register:'Hesap oluştur|Create account',reset:'Bağlantı gönder|Send reset link'}[mode])}</button>
      {mode!=='reset' && <button className="plain" type="button" disabled={busy} onClick={()=>run(()=>signInWithPopup(auth,new GoogleAuthProvider()))}>{t('Google ile devam et|Continue with Google')}</button>}
      <div className="actions">
        {mode!=='signin' && <button className="plain" type="button" disabled={busy} onClick={()=>{setMode('signin');setError('');setNote('');}}>{t('Giriş ekranı|Back to sign in')}</button>}
        {mode==='signin' && <>
          <button className="plain" type="button" disabled={busy} onClick={()=>{setMode('register');setError('');setNote('');}}>{t('Hesap oluştur|Create account')}</button>
          <button className="plain" type="button" disabled={busy} onClick={()=>{setMode('reset');setError('');setNote('');}}>{t('Şifremi unuttum|Forgot password')}</button>
        </>}
      </div>
      {note && <p role="status">{note}</p>}{error && <p className="error" role="alert">{error}</p>}
    </form></section>;
}

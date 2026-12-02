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
        'auth/invalid-credential':'auth.checkYourEmailOrPassword',
        'auth/weak-password':'auth.chooseAStrongerPassword',
        'auth/email-already-in-use':'auth.thisEmailIsAlreadyRegisteredSign',
        'auth/account-exists-with-different-credential':'auth.signInUsingTheMethodYou',
        'auth/unauthorized-domain':'auth.thisDomainIsNotAuthorizedFor',
        'auth/operation-not-allowed':'auth.thisSignInMethodIsDisabled',
        'auth/popup-blocked':'auth.allowTheGoogleSignInWindow',
      };
      setError(t(messages[failure.code] || 'auth.couldNotFinishPleaseTryAgain'));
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
        setNote(t('auth.ifAnAccountExistsAPassword'));
      } else if (mode==='register') {
        const result=await createUserWithEmailAndPassword(auth,email,password);
        await sendEmailVerification(result.user);
      } else {
        await signInWithEmailAndPassword(auth,email,password);
      }
    });
  }
  if(user) return <section className="setup"><h1>{t('auth.verifyYourEmail')}</h1>
    <p className="muted">{t('auth.openTheVerificationLinkInYour')} {user.email}</p>
    <div className="panel auth-actions">
      <button className="primary" disabled={busy} onClick={()=>run(async()=>{
        await user.reload();
        if(user.emailVerified) {await user.getIdToken(true); onVerified();}
        else setNote(t('auth.emailVerificationIsStillPending'));
      })}>{t('auth.iVerifiedMyEmail')}</button>
      <button className="plain" disabled={busy} onClick={()=>run(async()=>{await sendEmailVerification(user);setNote(t('auth.emailSent'));})}>{t('auth.sendVerificationEmail')}</button>
      <button className="plain" disabled={busy} onClick={()=>run(()=>signOut(auth))}>{t('app.signOut')}</button>
      {note && <p role="status">{note}</p>}{error && <p className="error" role="alert">{error}</p>}
    </div>
  </section>;
  const titles={signin:'auth.signInToRitim',register:'auth.createARitimAccount',reset:'auth.resetYourPassword'};
  return <section className="setup"><h1>{t(titles[mode])}</h1>
    <form className="panel setup-form" onSubmit={submit}>
      <label>{t('auth.email')}<input type="email" name="email" autoComplete="email" required/></label>
      {mode!=='reset' && <label>{t('auth.password')}<input type="password" name="password" autoComplete={mode==='signin'?'current-password':'new-password'} required minLength={mode==='register'?6:undefined}/></label>}
      <button className="primary" disabled={busy}>{t({signin:'auth.signIn',register:'auth.createAccount',reset:'auth.sendResetLink'}[mode])}</button>
      {mode!=='reset' && <button className="plain" type="button" disabled={busy} onClick={()=>run(()=>signInWithPopup(auth,new GoogleAuthProvider()))}>{t('auth.continueWithGoogle')}</button>}
      <div className="actions">
        {mode!=='signin' && <button className="plain" type="button" disabled={busy} onClick={()=>{setMode('signin');setError('');setNote('');}}>{t('auth.backToSignIn')}</button>}
        {mode==='signin' && <>
          <button className="plain" type="button" disabled={busy} onClick={()=>{setMode('register');setError('');setNote('');}}>{t('auth.createAccount')}</button>
          <button className="plain" type="button" disabled={busy} onClick={()=>{setMode('reset');setError('');setNote('');}}>{t('auth.forgotPassword')}</button>
        </>}
      </div>
      {note && <p role="status">{note}</p>}{error && <p className="error" role="alert">{error}</p>}
    </form></section>;
}

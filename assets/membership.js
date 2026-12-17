'use strict';
const page=document.body.dataset.page, status=document.querySelector('#status'), form=document.querySelector('#action');
const api='https://api.rise.michaeltech.ch/api/auth';
const say=s=>{status.textContent=s};
let pilotKey = '';

try {
  pilotKey = sessionStorage.getItem('rise_membership_test_key') || '';
} catch {
  pilotKey = '';
}

const preview = !/^[a-f0-9]{64}$/.test(pilotKey);
let token='';
if(['verify-email','reset-password'].includes(page)){
 token=new URLSearchParams(location.hash.slice(1)).get('token')||'';
 if(!preview) history.replaceState(null,'',location.pathname);
}
async function request(path,body){
 const r=await fetch(api+path,{method:body===undefined?'GET':'POST',credentials:'include',cache:'no-store',redirect:'error',headers:body===undefined?{'X-Membership-Test-Key':pilotKey}:{'Content-Type':'application/json','X-Membership-Test-Key':pilotKey},body:body===undefined?undefined:JSON.stringify(body)});
 if(!r.ok){const err=new Error(r.status===503?'Membership is temporarily unavailable.':r.status===429?'Too many requests. Please try later.':'Request unsuccessful. Check your details and try again.');err.status=r.status;throw err;}
 return r.json();
}
if(preview){if(form)form.addEventListener('submit',e=>e.preventDefault());say('Membership preview — account actions are not yet available.');}
else if(form){
 const button=form.querySelector('button');
 if(['verify-email','reset-password'].includes(page)&&!token){say('Open the link from your email.');}else button.disabled=false;
 form.addEventListener('submit',async event=>{
 event.preventDefault();
 if(button.disabled || preview) return;
 if(['verify-email','reset-password'].includes(page)&&!token){
   say('Open the link from your email.');
   return;
 }
 button.disabled=true;
 const f=Object.fromEntries(new FormData(form));
 try{
 if(f.password&&new TextEncoder().encode(f.password).length>72)throw new Error('Password must not exceed 72 UTF-8 bytes.');
 if(f.confirm!==undefined&&f.confirm!==f.password)throw new Error('Passwords do not match.');
 if(page==='register'){await request('/register',{firstName:f.firstName.trim(),lastName:f.lastName.trim(),email:f.email.trim(),password:f.password});form.reset();say('Account created. Check your inbox for verification instructions.');return;}
 if(page==='login'){await request('/login',{email:f.email.trim(),password:f.password});location.assign('/dashboard/');return;}
 if(page==='forgot-password'){await request('/forgot-password',{email:f.email.trim()});say('If an eligible account exists, instructions will be sent.');}
 if(page==='verify-email'){
   await request('/verify-email',{token});
   token='';
   say('Email verified successfully. You can now sign in.');
   return;
 }
 if(page==='reset-password'){
   await request('/reset-password',{
     token,
     newPassword:f.password
   });
   token='';
   form.reset();
   say('Password reset successfully. Please sign in.');
   return;
 }
 }catch(e){say(e instanceof Error?e.message:'Request failed.');}finally{button.disabled=['verify-email','reset-password'].includes(page)&&!token;}
 });
}
if(page==='dashboard'&&!preview){(async()=>{try{const {data:{user}}=await request('/me');for(const [id,value] of Object.entries({name:[user.firstName,user.lastName].filter(Boolean).join(' '),email:user.email,role:user.role,verified:user.emailVerified?'Email verified':'Email verification pending'}))document.getElementById(id).textContent=value;const avatar = document.querySelector('.premium-avatar');

if (avatar) {
    const initials = [user.firstName, user.lastName]
        .filter(value => typeof value === 'string' && value.trim())
        .map(value => Array.from(value.trim())[0])
        .join('')
        .toUpperCase();

    avatar.textContent = initials || 'RE';
}

document.querySelector('#profile').hidden=false;

const verificationPanel = document.querySelector('#verification-panel');
const resendButton = document.querySelector('#resend-verification');

if (user.emailVerified === false) {
  verificationPanel.hidden = false;

  resendButton.addEventListener('click', async () => {
    resendButton.disabled = true;

    try {
      await request('/resend-verification', {});
      say('If verification is required, instructions will be sent to your registered email address.');
    } catch (error) {
      say('Unable to request verification. Please try again later.');
    } finally {
      resendButton.disabled = false;
    }
  });
}document.querySelector('#logout').addEventListener('click',async()=>{try{await request('/logout',{});location.replace('/login/');}catch(e){say('Sign out failed. Please retry.');}});}catch(e){say('Unable to load your account. Please sign in again.');}})();}

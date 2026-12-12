import { useEffect, useRef, useState } from "react";
import { api } from "./accountUtils";

declare global {
  interface Window {
    google?: { accounts: { id: {
      initialize: (options:{client_id:string;nonce:string;callback:(response:{credential:string})=>void})=>void;
      renderButton: (element:HTMLElement,options:Record<string,unknown>)=>void;
    } } };
  }
}
type Props={disabled:boolean;onCredential:(payload:{credential:string;nonceId:string;nonce:string})=>void|Promise<void>};
const CLIENT_ID=(import.meta as ImportMeta & {env?:{VITE_GOOGLE_CLIENT_ID?:string}}).env?.VITE_GOOGLE_CLIENT_ID;
let scriptPromise:Promise<void>|null=null;
function loadGoogleScript(){
  if(window.google?.accounts?.id)return Promise.resolve();
  if(scriptPromise)return scriptPromise;
  scriptPromise=new Promise((resolve,reject)=>{
    const existing=document.querySelector<HTMLScriptElement>('script[data-google-identity="true"]');
    const script=existing||document.createElement("script");
    script.src="https://accounts.google.com/gsi/client";script.async=true;script.defer=true;script.dataset.googleIdentity="true";
    script.onload=()=>resolve();script.onerror=()=>{scriptPromise=null;reject(new Error("تعذر تحميل خدمة Google."));};
    if(!existing)document.head.appendChild(script);
  });
  return scriptPromise;
}
export default function GoogleSignInButton({disabled,onCredential}:Props){
  const mountRef=useRef<HTMLDivElement>(null);const credentialHandler=useRef(onCredential);const [ready,setReady]=useState(false);const [error,setError]=useState("");
  credentialHandler.current=onCredential;
  useEffect(()=>{
    let active=true;
    if(!CLIENT_ID){setError("تسجيل Google يحتاج إعداد معرّف التطبيق أولاً.");return;}
    (async()=>{
      try{
        const challenge=await api("/api/auth/google/nonce");
        if(!challenge?.nonce||!challenge?.nonceId)throw new Error("تعذر بدء التحقق بواسطة Google.");
        await loadGoogleScript();
        if(!active||!mountRef.current||!window.google?.accounts?.id)return;
        window.google.accounts.id.initialize({client_id:CLIENT_ID,nonce:challenge.nonce,callback:(response)=>{
          if(response.credential)void credentialHandler.current({credential:response.credential,nonceId:challenge.nonceId,nonce:challenge.nonce});
          else setError("Google ما رجّع بيانات تحقق صالحة.");
        }});
        const availableWidth = Math.floor(mountRef.current.clientWidth || 400);
        const buttonWidth = Math.min(400, Math.max(240, availableWidth));
        window.google.accounts.id.renderButton(mountRef.current,{type:"standard",theme:"outline",size:"large",text:"signin_with",shape:"pill",logo_alignment:"left",width:buttonWidth,locale:"ar"});
        setReady(true);
      }catch(reason){if(!active)return;setError(reason instanceof Error?reason.message:"تعذر تهيئة تسجيل Google.");}
    })();
    return()=>{active=false;};
  },[]);
  return <div className="google-signin-wrap" aria-label="تسجيل الدخول بواسطة Google" style={{display:"flex",justifyContent:"center",width:"100%",marginInline:"auto"}}>
    <div ref={mountRef} aria-disabled={disabled||!ready} style={{display:"flex",justifyContent:"center",width:"100%",maxWidth:400,minHeight:48,marginInline:"auto",opacity:disabled?0.55:1,pointerEvents:disabled?"none":"auto",filter:"drop-shadow(0 3px 5px rgba(49,55,48,.14))"}}/>
    {error&&<p className="account-feedback">{error}</p>}
  </div>;
}

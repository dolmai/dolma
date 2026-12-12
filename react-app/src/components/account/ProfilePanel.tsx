import { tw } from "../../tailwind";
import type { Dispatch, SetStateAction } from "react";
import { UserRound } from "lucide-react";
export type ProfileFormState={name:string;gender:string};
type Props={profile:ProfileFormState;setProfile:Dispatch<SetStateAction<ProfileFormState>>};
export default function ProfilePanel({profile,setProfile}:Props){return <section className={tw("profile-section profile-section-redesign profile-personal-section")} aria-labelledby="profile-personal-title">
<header className={tw("profile-section-heading profile-section-heading-redesign")}><span className={tw("profile-section-icon profile-section-icon-redesign")}><UserRound size={20}/></span><div><h2 id="profile-personal-title">المعلومات الشخصية</h2><p>الاسم والجنس المرتبطان بحسابك.</p></div></header>
<div className={tw("profile-fields-grid profile-fields-grid-redesign")}><label htmlFor="profile-full-name">الاسم الكامل<input id="profile-full-name" name="name" type="text" required minLength={2} maxLength={70} autoComplete="name" dir="auto" value={profile.name} onChange={e=>setProfile(c=>({...c,name:e.target.value}))} placeholder="اكتب اسمك الكامل"/></label>
<fieldset className={tw("profile-gender-fieldset")}><legend>الجنس</legend><div className={tw("profile-gender-options")} role="group" aria-label="اختيار الجنس">
<button type="button" className={tw("profile-gender-option",profile.gender==="male"&&"is-selected")} aria-pressed={profile.gender==="male"} onClick={()=>setProfile(c=>({...c,gender:"male"}))}><span className={tw("profile-gender-icon")} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 3h5v5"/><path d="m21 3-6.75 6.75"/><circle cx="10" cy="14" r="6"/></svg></span><span>ذكر</span></button>
<button type="button" className={tw("profile-gender-option",profile.gender==="female"&&"is-selected")} aria-pressed={profile.gender==="female"} onClick={()=>setProfile(c=>({...c,gender:"female"}))}><span className={tw("profile-gender-icon")} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15v7"/><path d="M9 19h6"/><circle cx="12" cy="9" r="6"/></svg></span><span>أنثى</span></button>
</div></fieldset></div></section>}

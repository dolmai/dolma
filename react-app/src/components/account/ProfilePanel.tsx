import { ArrowDown, ArrowUpRight, Circle, UserRound } from "lucide-react";
import { tw } from "../../tailwind";
import type { Dispatch, FormEvent, SetStateAction } from "react";

export type ProfileFormState = {
  name: string;
  gender: string;
};

type Props = {
  profile: ProfileFormState;
  setProfile: Dispatch<SetStateAction<ProfileFormState>>;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
};

export default function ProfilePanel({ profile, setProfile, saving, onSubmit }: Props) {
  return (
    <form className={tw("account-panel-card")} onSubmit={onSubmit}>
      <h2>البيانات الشخصية</h2>
      <p className={tw("account-save-note")}>عدّل معلوماتك واضغط حفظ؛ تنحفظ بحسابك وتبقى موجودة من أي جهاز.</p>
      <label htmlFor="profile-full-name">
        الاسم الكامل
        <input
          className={tw("profile-name-input")}
          id="profile-full-name"
          name="name"
          type="text"
          required
          minLength={2}
          maxLength={70}
          autoComplete="name"
          dir="auto"
          value={profile.name}
          onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))}
          placeholder="اكتب اسمك الكامل"
        />
      </label>
      <fieldset className={tw("gender-fieldset")}>
        <legend>الجنس</legend>
        <div className={tw("gender-choice")} role="group" aria-label="اختيار الجنس">
          <button
            type="button"
            className={tw("gender-choice-button", profile.gender === "male" && "gender-choice-button-selected")}
            aria-pressed={profile.gender === "male"}
            onClick={() => setProfile((current) => ({ ...current, gender: "male" }))}
          >
            <span className={tw("gender-choice-icon")}><Circle size={23} strokeWidth={1.8} aria-hidden="true" /><ArrowUpRight size={17} strokeWidth={1.8} aria-hidden="true" /></span>
            <span>ذكر</span>
          </button>
          <button
            type="button"
            className={tw("gender-choice-button", profile.gender === "female" && "gender-choice-button-selected")}
            aria-pressed={profile.gender === "female"}
            onClick={() => setProfile((current) => ({ ...current, gender: "female" }))}
          >
            <span className={tw("gender-choice-icon")}><Circle size={23} strokeWidth={1.8} aria-hidden="true" /><ArrowDown size={16} strokeWidth={1.8} aria-hidden="true" /></span>
            <span>أنثى</span>
          </button>
          <button
            type="button"
            className={tw("gender-choice-button", !profile.gender && "gender-choice-button-selected")}
            aria-pressed={!profile.gender}
            onClick={() => setProfile((current) => ({ ...current, gender: "" }))}
          >
            <UserRound size={22} />
            <span>بدون تحديد</span>
          </button>
        </div>
      </fieldset>
      <button className={tw("account-primary profile-save-button")} disabled={saving}>
        {saving ? "جارٍ حفظ بياناتك..." : "حفظ البيانات"}
      </button>
    </form>
  );
}

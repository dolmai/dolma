import { UserRound } from "lucide-react";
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
            <span className={tw("gender-choice-icon")} aria-hidden="true">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 3h5v5" />
                <path d="m21 3-6.75 6.75" />
                <circle cx="10" cy="14" r="6" />
              </svg>
            </span>
            <span className={tw("gender-choice-label")}>ذكر</span>
          </button>
          <button
            type="button"
            className={tw("gender-choice-button", profile.gender === "female" && "gender-choice-button-selected")}
            aria-pressed={profile.gender === "female"}
            onClick={() => setProfile((current) => ({ ...current, gender: "female" }))}
          >
            <span className={tw("gender-choice-icon")} aria-hidden="true">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 15v7" />
                <path d="M9 19h6" />
                <circle cx="12" cy="9" r="6" />
              </svg>
            </span>
            <span className={tw("gender-choice-label")}>أنثى</span>
          </button>
          <button
            type="button"
            className={tw("gender-choice-button", !profile.gender && "gender-choice-button-selected")}
            aria-pressed={!profile.gender}
            onClick={() => setProfile((current) => ({ ...current, gender: "" }))}
          >
            <UserRound size={22} />
            <span className={tw("gender-choice-label")}>بدون تحديد</span>
          </button>
        </div>
      </fieldset>
      <button className={tw("account-primary profile-save-button")} disabled={saving}>
        {saving ? "جارٍ حفظ بياناتك..." : "حفظ البيانات"}
      </button>
    </form>
  );
}

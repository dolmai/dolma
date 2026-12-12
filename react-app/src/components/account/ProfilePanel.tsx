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
            <svg className={tw("gender-avatar-image")} viewBox="0 0 96 96" role="img" aria-label="صورة رمزية لرجل">
              <circle cx="48" cy="48" r="46" fill="#edf1e9" />
              <path d="M19 83c3-17 14-26 29-26s26 9 29 26" fill="#74866f" />
              <path d="M31 38c0-17 8-26 19-26 12 0 19 10 19 26v7H31z" fill="#45594b" />
              <circle cx="48" cy="40" r="17" fill="#d9a982" />
              <path d="M31 37c1-15 9-23 19-23 11 0 18 9 18 22-7-2-13-7-16-13-5 8-12 12-21 14z" fill="#45594b" />
              <path d="M41 48c4 3 10 3 14 0" fill="none" stroke="#805b48" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span>ذكر</span>
          </button>
          <button
            type="button"
            className={tw("gender-choice-button", profile.gender === "female" && "gender-choice-button-selected")}
            aria-pressed={profile.gender === "female"}
            onClick={() => setProfile((current) => ({ ...current, gender: "female" }))}
          >
            <svg className={tw("gender-avatar-image")} viewBox="0 0 96 96" role="img" aria-label="صورة رمزية لامرأة">
              <circle cx="48" cy="48" r="46" fill="#f3ece8" />
              <path d="M18 84c2-17 14-27 30-27s28 10 30 27" fill="#a77d78" />
              <path d="M26 43c0-22 9-32 22-32 15 0 23 12 23 32v20H26z" fill="#654b4d" />
              <circle cx="48" cy="41" r="17" fill="#e5b99d" />
              <path d="M30 37c2-16 9-24 19-24 12 0 19 9 19 24-6-2-11-7-14-13-5 8-13 12-24 13z" fill="#654b4d" />
              <path d="M41 49c4 3 10 3 14 0" fill="none" stroke="#966d61" strokeWidth="2" strokeLinecap="round" />
            </svg>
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

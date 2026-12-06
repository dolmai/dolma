import { tw } from "../../tailwind";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import type { Preferences } from "./accountUtils";

type Props = {
  preferences: Preferences;
  setPreferences: Dispatch<SetStateAction<Preferences>>;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
};

export default function PreferencesPanel({ preferences, setPreferences, saving, onSubmit }: Props) {
  return (
    <form className={tw("account-panel-card")} onSubmit={onSubmit}>
      <h2>تفضيلات التحضير</h2>
      <p className={tw("account-save-note")}>هاي التفضيلات تنحفظ بحسابك، ونرجع نستخدمها عند تجهيز طلباتك. كل ملاحظة تقبل 300 حرف.</p>
      <label htmlFor="food-acidity">
        الحموضة
        <select id="food-acidity" name="acidity" value={preferences.acidity} onChange={event => setPreferences(current => ({ ...current, acidity: event.target.value }))}>
          <option value="light">خفيفة</option><option value="normal">معتدلة</option><option value="extra">أعلى</option>
        </select>
      </label>
      <label htmlFor="food-spice">
        البهارات
        <select id="food-spice" name="spice" value={preferences.spice} onChange={event => setPreferences(current => ({ ...current, spice: event.target.value }))}>
          <option value="mild">خفيفة</option><option value="normal">معتدلة</option><option value="hot">حارة</option>
        </select>
      </label>
      <label htmlFor="avoid-ingredients">
        مكونات لا تفضلها
        <textarea id="avoid-ingredients" name="avoidIngredients" maxLength={300} value={preferences.avoidIngredients} onChange={event => setPreferences(current => ({ ...current, avoidIngredients: event.target.value }))} placeholder="اكتب المكونات اللي تفضل نتجنبها" />
      </label>
      <label htmlFor="preparation-notes">
        ملاحظات التحضير
        <textarea id="preparation-notes" name="preparationNotes" maxLength={300} value={preferences.preparationNotes} onChange={event => setPreferences(current => ({ ...current, preparationNotes: event.target.value }))} placeholder="أي تفاصيل تساعدنا نحضّر طلبك مثل ما تحب" />
      </label>
      <button className={tw("account-primary")} disabled={saving}>{saving ? "جارٍ حفظ التفضيلات..." : "حفظ التفضيلات"}</button>
    </form>
  );
}

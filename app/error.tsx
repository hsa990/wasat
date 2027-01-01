"use client";
import { StepHeading } from "@/components/ui";
import { forgetAll } from "@/lib/store/store";

/** Trying again on top of the same stored data would only fail again, so both ways out drop it and load the page afresh. */
export default function ErrorScreen() {
  return (
    <main className="panel wide:inset-y-0">
      <div className="panel-body">
        <StepHeading step="error">الصفحة ما فتحت</StepHeading>
        <p className="mt-3">صار خلل عندنا، وما انرسل شي بسببه. إذا فتحتها من جديد، ترجع بيانات العرض من البداية.</p>
      </div>
      <div className="panel-foot">
        <button type="button" className="btn btn-primary" onClick={() => { forgetAll(); window.location.reload(); }}>أفتحها مرة ثانية</button>
        <a href="/" className="btn btn-quiet" onClick={forgetAll}>الصفحة الرئيسية</a>
      </div>
    </main>
  );
}

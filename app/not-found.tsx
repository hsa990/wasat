import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "وَسَط | الصفحة مو موجودة" };

export default function NotFound() {
  return (
    <main className="panel wide:inset-y-0">
      <div className="panel-body">
        <h1 className="text-[1.75rem] wide:text-[2rem]">ما فيه صفحة بهذا العنوان</h1>
        <p className="mt-3">يمكن الرابط قديم أو ناقص. من الصفحة الرئيسية توصل لكل شي.</p>
      </div>
      <div className="panel-foot">
        <Link href="/" className="btn btn-primary">الصفحة الرئيسية</Link>
      </div>
    </main>
  );
}

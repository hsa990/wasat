"use client";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "@/components/scene/bus";
import child from "./doors/child.webp";
import counsellor from "./doors/counsellor.webp";
import parent from "./doors/parent.webp";
import css from "./home.module.css";
import { walkThrough } from "./threshold";

/** The pictures are taken in the same world: DOORS=1 node tests/poster/look.mjs . */
const DOORS: { href: string; label: string; about: string; picture: StaticImageData }[] = [
  { href: "/child", label: "أنا طفل", about: "أختار شعوري، وأكلّم ماما أو بابا.", picture: child },
  { href: "/parent", label: "أنا أم أو أب", about: "أقرأ رسالة طفلي، وأردّ عليه بدون لوم.", picture: parent },
  { href: "/counsellor", label: "أنا مرشد أسري", about: "أتابع التنبيهات وطلبات المواعيد.", picture: counsellor },
];

/** The film's last beat: the camera has come down to the family, and the three ways in stand below them. */
export default function Doors() {
  const [chosen, choose] = useState<string | null>(null), router = useRouter();
  /** Only plain presses come here; Next.js leaves new tabs and windows to the browser. */
  const enter = (e: { preventDefault: () => void }, href: string) => {
    if (motion.isPaused() || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    e.preventDefault();
    if (walkThrough(href, () => router.push(href), () => choose(null))) choose(href);
  };
  return (
    <section id="enter" tabIndex={-1} aria-labelledby="enter-title" className={css.enter}>
      <span aria-hidden className={css.warm}><span className={css.picture}><Image src={child} alt="" sizes="132px" loading="eager" fetchPriority="low" /></span></span>
      <h2 id="enter-title">من أي باب؟</h2>
      <div className={css.foot}>
        <ul className={css.doors}>
          {DOORS.map(({ href, label, about, picture }) => (
            <li key={href}>
              <Link href={href} className={css.door} data-open={href === chosen ? "" : undefined} onNavigate={(e) => enter(e, href)}>
                <span aria-hidden className={css.picture}><Image src={picture} alt="" sizes="(min-width: 900px) 400px, 132px" /></span>
                <span className={css.words}><span className={css.name}>{label}</span><span className={css.about}>{about}</span></span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/live" className={css.live}>شوف الثلاث شاشات مباشرة</Link>
        <p className={css.note}>نموذج تجريبي من فريق{"\u00a0"}SYNTRA، وكل البيانات فيه خيالية.</p>
      </div>
    </section>
  );
}

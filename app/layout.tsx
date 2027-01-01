import type { Metadata, Viewport } from "next";
import { Readex_Pro } from "next/font/google";
import SceneHost from "@/components/scene/SceneHost";
import DemoPanel from "@/components/ui/DemoPanel";
import "./globals.css";

const readex = Readex_Pro({ subsets: ["arabic", "latin"], variable: "--font-readex", display: "swap" });

/** Vercel names the live address. A shared link needs the whole address of its picture. */
const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "وَسَط",
  openGraph: { type: "website", locale: "ar_SA", siteName: "وَسَط" },
  description: "وَسَط تطبيق للأطفال اللي أمهم وأبوهم منفصلين. الطفل يكتب اللي في قلبه لأمه ولّا أبوه، والتطبيق يساعدهم يردّون بدون لوم.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#1c1442" };

/** Runs before anything is painted. A reload must not flash the first screen over the one the child was on, or over the hidden one. */
const BEFORE_PAINT = `if(self!==top)document.documentElement.dataset.framed="";if(location.pathname==="/child")try{var d=document.documentElement.dataset,h=JSON.parse(sessionStorage.getItem("wasat-hide")||"null"),m=(history.state||{}).wasat;if(h&&h.hidden===true){d.hidden="true";document.title="نجوم"}if(d.hidden||(m&&m.s!=="threshold"))d.wait=""}catch(e){}`;
/** On a phone the picture stands above the sheet. Told here, so it is in its place from the first paint. */
const SHEET = `var p=document.querySelector(".panel");if(p)document.documentElement.style.setProperty("--sheet",p.offsetTop+"px")`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={readex.variable} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: BEFORE_PAINT }} />
        <noscript>
          <div className="no-script on-night relative z-10 m-auto min-h-svh content-center justify-items-start gap-4 px-[max(20px,calc(50vw-17rem))] text-paper">
            <h1 className="text-[1.75rem]">هالصفحة تحتاج JavaScript</h1>
            <p>شغّله من إعدادات المتصفح، وبعدها حدّث الصفحة.</p>
            <p>للمساعدة الحين، مساندة الطفل <a className="font-semibold underline" href="tel:116111">116111</a> والطوارئ <a className="font-semibold underline" href="tel:911">911</a>.</p>
            <a className="btn btn-primary" href="/">الصفحة الرئيسية</a>
          </div>
        </noscript>
        <SceneHost />
        {children}
        <script dangerouslySetInnerHTML={{ __html: SHEET }} />
        <DemoPanel />
      </body>
    </html>
  );
}

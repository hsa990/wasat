"use client";
import ErrorScreen from "./error";
import "./globals.css";

/** Replaces the whole document when the layout itself fails, so it brings its own html, styles and font names. */
export default function GlobalError() {
  return (
    <html lang="ar" dir="rtl" style={{ "--font-readex": '"Readex Pro"' } as React.CSSProperties}>
      <body>
        <title>وَسَط</title>
        <ErrorScreen />
      </body>
    </html>
  );
}

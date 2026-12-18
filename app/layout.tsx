import "./style.css";
import { GeistSans } from "geist/font/sans";
export const metadata = {
  title: "ClassFlow · Your classroom, simplified.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.png", apple: "/icon.png" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.className}>
      <body>{children}</body>
    </html>
  );
}

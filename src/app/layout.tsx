import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
import { Geist } from "next/font/google";
import { container, headerContainer } from "@/lib/styles";
import { UserMenu } from "@/components/UserMenu";
import { HeaderNav, TabBar } from "@/components/SiteNav";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Eupepsia Timeless Collection", template: "%s | Eupepsia Timeless Collection" },
  robots: { index: false, follow: false },
};

// viewport-fit=cover lets the tab bar pad itself clear of the iPhone home indicator.
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans text-ink">
        <header className="border-b border-line">
          {/* One line: logo, links (desktop), name. Phones and tablets get the links as a tab bar at the bottom. */}
          <div className={`${headerContainer} flex min-h-14 items-center justify-between gap-x-8 py-2 lg:min-h-16 lg:py-3`}>
            <Link href="/orders" className="flex min-w-0 items-center gap-2.5 text-[15px] font-semibold tracking-tight text-black sm:gap-3 sm:text-lg">
              <Image src="/eupepsia-mark.svg" alt="" width={21} height={36} priority className="h-8 w-auto sm:h-9" />
              <span className="truncate">
                Eupepsia <span className="font-normal">Timeless Collection</span>
              </span>
            </Link>
            <HeaderNav />
            <UserMenu />
          </div>
        </header>
        <main className={`${container} flex-1 pt-5 pb-[calc(88px+env(safe-area-inset-bottom))] sm:pt-8 lg:py-10`}>{children}</main>
        <TabBar />
      </body>
    </html>
  );
}

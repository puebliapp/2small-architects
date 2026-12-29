import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { UIProvider } from "@/context/UIContext";
import AboutDrawer from "@/components/AboutDrawer";
import CustomCursor from "@/components/CustomCursor";
import ContactButton from "@/components/ContactButton";
import { getSiteSettings, getTeamMembers } from "@/lib/db";
import { DEFAULT_PRIMARY_COLOR, normalizeHexColor } from "@/lib/theme";

const manrope = Manrope({ subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  const { faviconUrl } = await getSiteSettings();

  return {
    title: "2 Small Architects",
    description: "Portfolio of 2 Small Architects",
    icons: { icon: faviconUrl || "/favicon.ico" },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [teamMembers, settings] = await Promise.all([getTeamMembers(), getSiteSettings()]);
  const primaryColor = normalizeHexColor(settings.primaryColor) ?? DEFAULT_PRIMARY_COLOR;

  return (
    <html lang="en" style={{ "--primary": primaryColor } as React.CSSProperties}>
      <body className={manrope.className}>
        <UIProvider>
          <CustomCursor />
          <ContactButton />
          <Header />
          <AboutDrawer initialMembers={teamMembers} />
          <main style={{ minHeight: '100vh' }}>
            {children}
          </main>
          <Footer />
        </UIProvider>
      </body>
    </html>
  );
}

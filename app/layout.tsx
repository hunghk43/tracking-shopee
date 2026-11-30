import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";

const beVietnam = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Theo dõi vận đơn | GHN · SPX",
  description: "Tra cứu và theo dõi vận đơn GHN, SPX (Shopee Express) tự động. Nhận thông báo khi trạng thái thay đổi.",
  keywords: "tra cứu vận đơn, GHN, SPX, Shopee Express, theo dõi đơn hàng",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#F4F6F8",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <head>
        <link rel="icon" href="/favicon.ico" />
      </head>
      <body className={`${beVietnam.className} antialiased`}>{children}</body>
    </html>
  );
}

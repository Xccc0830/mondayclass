import type { Metadata } from "next";
import { AppShell } from "@/components/common/app-shell";
import { PlatformStoreProvider } from "@/lib/demo/platform-store";
import "./globals.css";

export const metadata: Metadata = {
  title: "MondayClass 健身教練平台",
  description:
    "整合學員健康檔案、每日飲食運動打卡、教練課程預約、客製化課表與營運分析儀表板。",
};

interface RootLayoutProps {
  children: React.ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="zh-Hant-TW">
      <body>
        <PlatformStoreProvider>
          <AppShell>{children}</AppShell>
        </PlatformStoreProvider>
      </body>
    </html>
  );
}

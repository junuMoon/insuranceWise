import type { Metadata } from "next";
import "./styles.css";

export const metadata: Metadata = {
  title: "InsuranceWise",
  description: "Cancer insurance comparison assistant"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}

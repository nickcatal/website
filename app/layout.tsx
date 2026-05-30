import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nick Catalano",
  description:
    "Nick Catalano - Engineering Leader, Product Builder, Problem Solver",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

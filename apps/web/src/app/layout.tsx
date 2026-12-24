import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "One Inbox | Workspace inbox",
  description: "A shared workspace for customer conversations and message review.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en"><body>{children}</body></html>;
}

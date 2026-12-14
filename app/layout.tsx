import type { ReactNode } from "react";
import "../src/web/styles.css";
import "../src/web/styles-mission09.css";
import "../src/web/styles-neumorphic.css";
import "./theme.css";
import "../src/web/styles-rebuild.css";
import "../src/web/styles-v2.css";
import "../src/web/design/tokens.css";
import "../src/web/design/components.css";
import "../src/web/design/visual-first.css";
import "../src/web/design/theme-obsidian.css";
import "../src/web/design/shell-workbench.css";
import { themeBootScript } from "../src/web/lib/theme";
export const metadata = {
  title: "TESSERACT · Financial Intelligence",
  description: "Centro de inteligência financeira e IA",
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" data-theme="dark" data-appearance="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import { poppinsFont } from "@/config/fonts";
import { Providers } from "@/components/providers/Providers";

import "@/app/globals.css";

export const metadata: Metadata = {
  title: {
    template: '%s | TheNextTicket',
    default: 'Inicio | TheNextTicket',
  },
  icons: { icon: { url: "/favicon.png", type: "image/png", sizes: "64x64" } },
  description: 'TheNextTicket es una plataforma de eventos sociales que te conecta con experiencias únicas cerca de ti. Descubre, comparte y únete a eventos organizados por personas como tú.',
}

export default function RootDocument({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body
        className={`${poppinsFont} antialiased`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

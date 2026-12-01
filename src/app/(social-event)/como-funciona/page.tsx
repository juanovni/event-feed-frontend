import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, Megaphone, Ticket } from "lucide-react";

export const metadata: Metadata = {
  title: "Cómo funciona",
  description: "Descubre cómo organizar, promover y encontrar eventos en Ecuador con TheNextTicket.",
};

const sections = [
  {
    id: "organizadores",
    label: "Organizadores",
    title: "Publica tu evento y gestiona tus entradas",
    icon: CalendarDays,
    details: [
      "Crea tu evento, agrega el lugar y la fecha, y define los tipos de entrada y precios en USD.",
      "Envía tu evento a revisión y consulta su estado desde Mis eventos.",
      "Consulta tus ventas y valida las entradas el día del evento desde el control de acceso.",
    ],
    href: "/my-events",
    action: "Ir a Mis eventos",
  },
  {
    id: "promotores",
    label: "Promotores",
    title: "Comparte el evento y sigue tus ventas",
    icon: Megaphone,
    details: [
      "Acepta la invitación que te envía el organizador para participar como promotor.",
      "Comparte tu enlace personal para que las compras realizadas a través de él se asocien a tu promoción.",
      "Consulta las ventas atribuidas y las comisiones según tu acuerdo con el organizador.",
    ],
    href: "/promoters",
    action: "Ir a Promotores",
  },
  {
    id: "asistentes",
    label: "Asistentes",
    title: "Encuentra tu próximo plan",
    icon: Ticket,
    details: [
      "Explora los próximos eventos en Ecuador o busca un plan cerca de ti en el mapa.",
      "Revisa la fecha, el lugar y el precio en USD antes de comprar tu entrada.",
      "Abre la sección Tickets para mostrar tu entrada al llegar al evento.",
    ],
    href: "/explorar",
    action: "Explorar eventos",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="px-4 pb-16 pt-16 sm:px-8 md:pt-10">
      <header className="border-b border-white/15 pb-10">
        <h1 className="text-sm font-semibold text-[var(--brand-accent)]">Cómo funciona TheNextTicket</h1>
        <p className="mt-4 max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
          Del primer anuncio a la entrada.
        </p>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-neutral-300 sm:text-lg">
          Un concierto, una fiesta o un festival empieza mucho antes de que se abran las puertas.
          En TheNextTicket puedes descubrir eventos en Ecuador, publicar el tuyo o ayudar a que llegue a más personas.
        </p>
        <nav aria-label="Cómo funciona por perfil" className="mt-7 flex flex-wrap gap-2">
          {sections.map(({ id, label }) => (
            <a key={id} href={`#${id}`} className="rounded-full border border-white/25 px-4 py-2 text-sm font-semibold hover:border-[var(--brand-accent)] hover:text-[var(--brand-accent)]">
              {label}
            </a>
          ))}
        </nav>
      </header>

      {sections.map(({ id, label, title, icon: Icon, details, href, action }) => (
        <section key={id} id={id} aria-labelledby={`${id}-titulo`} className="scroll-mt-16 border-b border-white/15 py-9 sm:grid sm:grid-cols-[1fr_1.2fr] sm:gap-10">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-[var(--brand-accent)]">
              <Icon className="size-5" aria-hidden="true" /> {label}
            </p>
            <h2 id={`${id}-titulo`} className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
          </div>
          <div className="mt-4 sm:mt-0">
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-neutral-300 marker:text-[var(--brand-accent)] sm:text-base">
              {details.map(detail => <li key={detail}>{detail}</li>)}
            </ul>
            <Link href={href} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--brand-accent)] hover:underline">
              {action} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      ))}

      <section className="mt-9 rounded-2xl border border-white/15 bg-neutral-900 p-5 sm:p-7">
        <h2 className="text-xl font-bold">Así sería un concierto en Quito</h2>
        <p className="mt-2 max-w-2xl leading-relaxed text-neutral-300">
          El organizador publica el concierto y fija el precio de las entradas en USD. Una promotora
          comparte su enlace. Una persona compra desde su celular y muestra su entrada al llegar.
        </p>
      </section>
    </div>
  );
}

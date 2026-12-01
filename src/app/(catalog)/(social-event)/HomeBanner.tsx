import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import { Button } from "@/components/ui/button";

const focusStyle = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)]";

interface HomeBannerProps {
  exploreHref: string;
}

export function HomeBanner({ exploreHref }: HomeBannerProps) {
  const sizes = "(min-width: 768px) calc(100vw - 16rem), 100vw";

  return (
    <section aria-label="Banner de Inicio" className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#080808]">
      <div className="relative isolate flex min-h-[440px] flex-col md:h-[460px] md:justify-center">
        <div className="relative h-48 sm:h-52 md:absolute md:inset-0 md:-z-10 md:h-full">
          <Image
            src="/images/home-concert-banner.png"
            alt=""
            fill
            draggable={false}
            priority
            sizes={sizes}
            className="object-cover object-right"
          />
          <div className="absolute inset-0 bg-linear-to-t from-[#080808] via-transparent to-transparent md:bg-linear-to-r md:from-[#080808] md:via-[#080808]/80 md:to-transparent" />
        </div>

        <div className="relative -mt-9 w-full px-5 pb-12 md:mt-0 md:px-6 md:py-8">
          <h1 className="text-[clamp(2.25rem,5.5vw,4.75rem)] leading-[1.01] font-bold tracking-[-0.065em] text-white">
            <span className="block">Sal de lo típico.</span>
            <span className="block">Encuentra lo que</span>
            <span className="block text-[var(--brand-accent)]">te mueve.</span>
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-neutral-300 sm:text-base md:mt-7">
            Descubre experiencias únicas cerca de ti y encuentra planes que realmente valen la pena.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg" className={`brand-button brand-button-motion brand-button-prominent min-h-12 rounded-full has-[>svg]:px-6 ${focusStyle}`}>
              <Link href={exploreHref}>
                Explorar eventos <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className={`min-h-12 rounded-full border-white/30 bg-black/30 text-white hover:bg-white/10 has-[>svg]:px-6 ${focusStyle}`}>
              <Link href="/como-funciona">
                <Play className="size-4" aria-hidden="true" />
                Cómo funciona
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

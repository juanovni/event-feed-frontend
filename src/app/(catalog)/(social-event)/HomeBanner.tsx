import { getImageProps } from "next/image";
import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import { Button } from "@/components/ui/button";

const focusStyle = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)]";

interface HomeBannerProps {
  exploreHref: string;
  inCarousel?: boolean;
}

export function HomeBanner({ exploreHref, inCarousel = false }: HomeBannerProps) {
  const { props: desktopImage } = getImageProps({
    src: "/images/home-concert-banner.png",
    alt: "",
    fill: true,
    sizes: "(min-width: 768px) calc(100vw - 16rem), 100vw",
    fetchPriority: "high",
    loading: "eager",
    draggable: false,
    className: "object-cover object-top md:object-right",
  });
  const { props: mobileImage } = getImageProps({
    src: "/images/home-concert-banner-mobile.png",
    alt: "",
    fill: true,
    sizes: "100vw",
  });

  return (
    <section aria-label="Banner de Inicio" className="relative isolate flex w-full flex-col overflow-hidden bg-[#080808]">
      <div className="relative isolate flex flex-1 flex-col max-md:aspect-[9/16] md:min-h-[460px] md:justify-center">
        <div className="absolute inset-0 -z-10">
          <picture>
            <source media="(max-width: 767px)" srcSet={mobileImage.srcSet} sizes={mobileImage.sizes} />
            {/* eslint-disable-next-line @next/next/no-img-element -- Responsive art direction uses optimized Next.js sources. */}
            <img {...desktopImage} />
          </picture>
          <div className="absolute inset-0 bg-linear-to-b from-black/25 via-black/30 to-transparent md:bg-linear-to-r md:from-[#080808] md:via-[#080808]/80 md:to-transparent" />
        </div>

        <div className={`relative w-full pb-12 pt-[clamp(3.5rem,9svh,5.5rem)] text-center md:py-8 md:text-left ${inCarousel ? "px-10 md:px-16" : "px-5 md:px-6"}`}>
          <h1 className="text-[clamp(2.25rem,5.5vw,4.75rem)] leading-[1.01] font-bold tracking-[-0.065em] text-white">
            <span className="block">Sal de lo típico.</span>
            <span className="block">Encuentra lo que</span>
            <span className="block text-[var(--brand-accent)]">te mueve.</span>
          </h1>
          <p className="hidden sm:block mx-auto mt-5 max-w-md text-sm leading-relaxed text-neutral-300 sm:text-base md:mx-0 md:mt-7">
            Descubre experiencias únicas cerca de ti y encuentra planes que realmente valen la pena.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3 md:justify-start">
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

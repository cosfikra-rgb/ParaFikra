"use client";

import * as React from "react";
import Autoplay from "embla-carousel-autoplay";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Product } from "@/lib/types";
import { ProductCard } from "@/components/store/product-card";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/store/language-provider";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";

interface ClassicBannerProps {
  products: Product[];
  badgeLabel?: string;
  autoSlideDelay?: number;
}

export function ClassicBanner({
  products,
  badgeLabel = "Nouveau",
  autoSlideDelay = 4500,
}: ClassicBannerProps) {
  const { t, dir } = useLanguage();
  const rtl = dir === "rtl";
  const [api, setApi] = React.useState<CarouselApi>();
  const [current, setCurrent] = React.useState(0);
  const [count, setCount] = React.useState(0);

  const autoplay = React.useRef(
    Autoplay({
      delay: autoSlideDelay,
      stopOnInteraction: false,
      stopOnMouseEnter: true,
    })
  );

  React.useEffect(() => {
    if (!api) return;
    setCount(api.scrollSnapList().length);
    setCurrent(api.selectedScrollSnap());
    const onSelect = () => setCurrent(api.selectedScrollSnap());
    api.on("select", onSelect);
    api.on("reInit", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api]);

  // Mouse wheel / trackpad horizontal swipe
  React.useEffect(() => {
    if (!api) return;
    const node = api.rootNode();
    let locked = false;
    const unlockTimer = { current: undefined as ReturnType<typeof setTimeout> | undefined };
    const onWheel = (event: WheelEvent) => {
      // Only hijack horizontal intent — vertical wheel keeps scrolling the page
      if (Math.abs(event.deltaY) >= Math.abs(event.deltaX)) return;
      event.preventDefault();
      if (locked) return;
      locked = true;
      if (event.deltaX > 0) api.scrollNext();
      else api.scrollPrev();
      unlockTimer.current = setTimeout(() => {
        locked = false;
      }, 450);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      node.removeEventListener("wheel", onWheel);
      if (unlockTimer.current) clearTimeout(unlockTimer.current);
    };
  }, [api]);

  if (!products || products.length === 0) return null;

  return (
    <div className="group/carousel relative">
      <Carousel
        setApi={setApi}
        plugins={[autoplay.current]}
        opts={{
          direction: dir,
          loop: true,
          align: "start",
          slidesToScroll: 1,
          containScroll: "trimSnaps",
        }}
        className="w-full"
      >
        <CarouselContent className="-ms-3 sm:-ms-4">
          {products.map((product, index) => (
            <CarouselItem
              key={product.id}
              className="relative ps-3 basis-[80%] sm:ps-4 sm:basis-1/2 lg:basis-1/3"
            >
              {badgeLabel && (
                <span className="absolute end-2 top-2 z-20 rounded-full bg-[#073570] px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[1.2px] text-white">
                  {badgeLabel}
                </span>
              )}
              <ProductCard product={product} index={index} />
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>

      {/* Arrows */}
      <button
        type="button"
        onClick={() => api?.scrollPrev()}
        aria-label={t("carousel.prev")}
        className="absolute start-0 -translate-x-1/2 rtl:translate-x-1/2 top-1/2 z-20 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-[#e4eaf1] bg-white text-[#073570] shadow-sm transition-all hover:bg-[#f8f9fb] sm:size-11"
      >
        <ChevronLeft className="size-5 rtl:rotate-180" />
      </button>
      <button
        type="button"
        onClick={() => api?.scrollNext()}
        aria-label={t("carousel.next")}
        className="absolute end-0 translate-x-1/2 rtl:-translate-x-1/2 top-1/2 z-20 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-[#e4eaf1] bg-white text-[#073570] shadow-sm transition-all hover:bg-[#f8f9fb] sm:size-11"
      >
        <ChevronRight className="size-5 rtl:rotate-180" />
      </button>

      {/* Dots */}
      <div className="mt-7 flex items-center justify-center gap-2">
        {Array.from({ length: count || products.length }).map((_, index) => (
          <button
            key={index}
            type="button"
            onClick={() => api?.scrollTo(index)}
            aria-label={`${t("carousel.goto")} ${index + 1}`}
            className={cn(
              "h-2 cursor-pointer rounded-full transition-all duration-300",
              current === index
                ? "w-7 bg-[#073570]"
                : "w-2 bg-[#c4d2e2] hover:bg-[#9db0c5]"
            )}
          />
        ))}
      </div>
    </div>
  );
}

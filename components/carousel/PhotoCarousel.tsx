"use client";

import { useCallback, useEffect, useRef } from "react";
import Image from "next/image";
import { useParams } from "next/navigation";

import Autoplay from "embla-carousel-autoplay";
import useEmblaCarousel from "embla-carousel-react";
import type { EmblaCarouselType, EmblaOptionsType } from "embla-carousel";

import { PrevButton, NextButton, usePrevNextButtons } from "./CarouselArrows";

import type { PropType } from "@/types/carousel";

const DEFAULT_OPTIONS: EmblaOptionsType = { loop: true };

type LocalisedAlt = { fr: string; en: string; de: string };

const isLocalisedAlt = (alt: unknown): alt is LocalisedAlt =>
  !!alt && typeof alt === "object" && "fr" in alt && "en" in alt && "de" in alt;

const PhotoCarousel: React.FC<PropType> = (props) => {
  const { slides, options } = props;

  const params = useParams();
  const locale =
    params?.locale === "fr" ||
    params?.locale === "en" ||
    params?.locale === "de"
      ? params.locale
      : "en";

  const carouselRef = useRef<HTMLDivElement>(null);
  const isVisibleRef = useRef(false);
  const isHoveredRef = useRef(false);

  const [emblaRef, emblaApi] = useEmblaCarousel(options ?? DEFAULT_OPTIONS, [
    Autoplay({
      delay: 4000,
      playOnInit: false,
      stopOnInteraction: false,
    }),
  ]);

  const canAutoplay = useCallback(
    () => isVisibleRef.current && !isHoveredRef.current,
    [],
  );

  // Only autoplay when at least 50% of the carousel is visible.
  useEffect(() => {
    const carousel = carouselRef.current;

    if (!carousel || !emblaApi) return;

    const syncAutoplay = () => {
      const autoplay = emblaApi.plugins()?.autoplay;
      if (!autoplay) return;

      if (canAutoplay()) {
        if (!autoplay.isPlaying()) {
          autoplay.play();
        }
      } else {
        autoplay.stop();
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisibleRef.current = entry.intersectionRatio >= 0.5;
        syncAutoplay();
      },
      { threshold: 0.5 },
    );

    // Prevent automatic restarts after interactions when not visible.
    const onAutoplayPlay = () => {
      queueMicrotask(() => {
        if (!canAutoplay()) {
          emblaApi.plugins()?.autoplay?.stop();
        }
      });
    };

    observer.observe(carousel);

    emblaApi.on("autoplay:play", onAutoplayPlay);
    emblaApi.on("reInit", syncAutoplay);

    return () => {
      observer.disconnect();
      isVisibleRef.current = false;

      emblaApi.off("autoplay:play", onAutoplayPlay);
      emblaApi.off("reInit", syncAutoplay);

      emblaApi.plugins()?.autoplay?.stop();
    };
  }, [emblaApi, canAutoplay]);

  const onNavButtonClick = useCallback(
    (emblaApi: EmblaCarouselType) => {
      const autoplay = emblaApi?.plugins()?.autoplay;
      if (!autoplay) return;

      if (!canAutoplay()) {
        autoplay.stop();
        return;
      }

      const resetOrStop =
        autoplay.options.stopOnInteraction === false
          ? autoplay.reset
          : autoplay.stop;

      resetOrStop();
    },
    [canAutoplay],
  );

  const { onPrevButtonClick, onNextButtonClick } = usePrevNextButtons(
    emblaApi,
    onNavButtonClick,
  );

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        onPrevButtonClick();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onNextButtonClick();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onPrevButtonClick, onNextButtonClick]);

  return (
    <section className="w-full">
      <div
        ref={carouselRef}
        aria-roledescription="carousel"
        className="relative my-4"
        onMouseEnter={() => {
          isHoveredRef.current = true;
          emblaApi?.plugins()?.autoplay?.stop();
        }}
        onMouseLeave={() => {
          isHoveredRef.current = false;

          if (canAutoplay()) {
            emblaApi?.plugins()?.autoplay?.play();
          }
        }}
      >
        <div className="overflow-hidden" ref={emblaRef}>
          <div className="flex -ml-4">
            {slides.map((slide, index) => (
              <div className="shrink-0 w-full pl-4" key={index}>
                <div className="relative rounded-3xl aspect-3/2 overflow-hidden">
                  <Image
                    src={slide.src}
                    alt={
                      typeof slide.alt === "string"
                        ? slide.alt
                        : isLocalisedAlt(slide.alt)
                          ? slide.alt[locale] ||
                            slide.alt.en ||
                            slide.alt.fr ||
                            slide.alt.de
                          : ""
                    }
                    fill
                    sizes="(min-width: 1152px) 1072px, (min-width: 768px) calc(100vw - 80px), calc(100vw - 24px)"
                    className="object-cover"
                    priority={index === 0}
                    loading={index === 0 ? "eager" : "lazy"}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <PrevButton onClick={onPrevButtonClick} />
        <NextButton onClick={onNextButtonClick} />
      </div>
    </section>
  );
};

export default PhotoCarousel;

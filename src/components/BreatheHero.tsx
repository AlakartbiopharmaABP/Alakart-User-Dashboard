import { useEffect, useState } from "react";
import { preloadHeroImage } from "../lib/preloadHeroImage";
import {
  getCachedPromotionalBannerUrl,
  getPromotionalBanners,
} from "../services/homeService";

const SERENE_BREATHING_BANNER =
  "banner_1797076027492_Serene_Breathing_Exercises_App_Banner.webp";

export default function BreatheHero() {
  const [bannerUrl, setBannerUrl] = useState<string | null>(() =>
    getCachedPromotionalBannerUrl(SERENE_BREATHING_BANNER),
  );
  const [bannerStatus, setBannerStatus] = useState<
    "loading" | "ready" | "error"
  >("loading");

  if (bannerUrl) preloadHeroImage(bannerUrl);

  useEffect(() => {
    let isActive = true;

    async function loadBanner() {
      try {
        const banners = await getPromotionalBanners();
        const banner = banners.find(
          (item) => item.title === SERENE_BREATHING_BANNER,
        );

        if (!banner) {
          console.warn(
            `Breathe Better banner was not found in Supabase Storage: ${SERENE_BREATHING_BANNER}`,
          );
          if (isActive) setBannerStatus("error");
          return;
        }

        if (isActive) {
          preloadHeroImage(banner.image_url);
          setBannerUrl(banner.image_url);
        }
      } catch (error) {
        console.error("Failed to load the Breathe Better banner:", error);
        if (isActive) setBannerStatus("error");
      }
    }

    void loadBanner();

    return () => {
      isActive = false;
    };
  }, []);

  return (
    <section
      className="bb-hero"
      aria-label="Breathe Better banner"
      aria-busy={bannerStatus === "loading"}
    >
      <style>{`
        .bb-hero {
          position: relative;
          isolation: isolate;
          display: block;
          width: min(1700px, 90vw);
          height: auto;
          aspect-ratio: 1983 / 793;
          overflow: hidden;
          margin: 0 0 30px 50%;
          transform: translateX(-50%);
          border: 0;
          border-radius: 0;
          background: #173b29;
          box-shadow: none;
        }

        .bb-hero-banner-image {
          position: absolute;
          inset: 0;
          display: block;
          width: 100%;
          height: 100%;
          object-fit: contain;
          object-position: center;
          opacity: 1;
        }

        @media (max-width: 650px) {
          .bb-hero {
            margin-bottom: 22px;
            border-radius: 0;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .bb-hero-banner-image {
            transition: none;
          }
        }
      `}</style>

      {bannerUrl && bannerStatus !== "error" && (
        <img
          className="bb-hero-banner-image"
          src={bannerUrl}
          alt="Serene Breathing Exercises App Banner"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          onLoad={() => setBannerStatus("ready")}
          onError={() => {
            console.error(
              `Failed to load the Breathe Better banner from Supabase Storage: ${SERENE_BREATHING_BANNER}`,
            );
            setBannerStatus("error");
          }}
        />
      )}
    </section>
  );
}

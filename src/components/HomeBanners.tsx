import { scrollToSection } from '../lib/motion';

type BannerLike = {
  image_url?: unknown;
  image?: unknown;
  url?: unknown;
  title?: unknown;
  caption?: unknown;
  subtitle?: unknown;
  link?: unknown;
  href?: unknown;
  is_active?: unknown;
  active?: unknown;
};

type Banner = {
  image: string;
  title: string;
  link: string;
};

function normalizeBanners(value: unknown): Banner[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((raw) => {
      const item = raw && typeof raw === 'object' ? (raw as BannerLike) : null;
      if (!item) return null;
      if (item.is_active === false || item.active === false) return null;
      const image = String(item.image_url ?? item.image ?? item.url ?? '').trim();
      if (!image) return null;
      return {
        image,
        title: String(item.title ?? item.caption ?? item.subtitle ?? '').trim(),
        link: String(item.link ?? item.href ?? '').trim(),
      };
    })
    .filter((item): item is Banner => Boolean(item));
}

export default function HomeBanners({ banners }: { banners: unknown }) {
  const items = normalizeBanners(banners);
  if (!items.length) return null;

  return (
    <section className="home-banners" aria-label="عروض وتشكيلات المتجر">
      <div className="home-banners-track" data-lenis-prevent>
        {items.map((banner, index) => {
          const isHash = banner.link.startsWith('#');
          const isExternal = /^https?:\/\//i.test(banner.link);
          const content = (
            <>
              <img
                src={banner.image}
                alt={banner.title || ''}
                loading={index === 0 ? 'eager' : 'lazy'}
                decoding="async"
                width={900}
                height={506}
              />
              {banner.title ? <span className="home-banner-title">{banner.title}</span> : null}
            </>
          );
          if (!banner.link) {
            return (
              <article className="home-banner-card" key={`${banner.image}-${index}`}>
                {content}
              </article>
            );
          }
          return (
            <a
              className="home-banner-card"
              key={`${banner.image}-${index}`}
              href={banner.link}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noreferrer' : undefined}
              onClick={
                isHash
                  ? (e) => {
                      e.preventDefault();
                      scrollToSection(banner.link.slice(1));
                    }
                  : undefined
              }
            >
              {content}
            </a>
          );
        })}
      </div>
    </section>
  );
}

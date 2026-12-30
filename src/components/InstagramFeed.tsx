import { Instagram } from 'lucide-react';
import { INSTAGRAM_WIDGET_URL } from '../instagramFeed';
import Reveal from './Reveal';

export default function InstagramFeed({ instagramUrl }: { instagramUrl: string }) {
  if (!INSTAGRAM_WIDGET_URL) return null;

  return (
    <section className="section instagram-feed" id="instagram">
      <Reveal className="section-head bestsellers-head offers-head">
        <div>
          <h2>من إنستغرام</h2>
          <span className="bestsellers-sub">آخر منشوراتنا على @a.t.silver</span>
        </div>
        <a className="link-btn" href={instagramUrl} target="_blank" rel="noreferrer">
          تابعينا على إنستغرام <Instagram size={16} />
        </a>
      </Reveal>
      <Reveal className="instagram-embed">
        <iframe
          src={INSTAGRAM_WIDGET_URL}
          title="آخر منشورات AT Silver على إنستغرام"
          loading="lazy"
          allow="autoplay; fullscreen"
          allowTransparency
          frameBorder={0}
          scrolling="no"
        />
      </Reveal>
    </section>
  );
}

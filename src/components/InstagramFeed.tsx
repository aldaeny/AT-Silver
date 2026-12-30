import { useEffect, useState } from 'react';
import { Instagram } from 'lucide-react';
import { INSTAGRAM_FEED_URL } from '../instagramFeed';
import Reveal from './Reveal';

type InstagramPostSize = {
  mediaUrl?: string;
};

type InstagramPost = {
  id: string;
  caption?: string;
  altText?: string;
  permalink?: string;
  mediaType?: string;
  mediaUrl?: string;
  visibility?: string;
  sizes?: Record<string, InstagramPostSize | undefined>;
};

type FeedCache = {
  fetchedAt: number;
  username: string;
  posts: InstagramPost[];
};

const CACHE_KEY = 'ats-instagram-feed-v1';
const CACHE_TTL = 5 * 60 * 1000;

function postImageUrl(post: InstagramPost) {
  const sized = post.sizes?.medium?.mediaUrl || post.sizes?.large?.mediaUrl || post.sizes?.small?.mediaUrl;
  if (sized) return sized;
  if (post.mediaType === 'VIDEO') return '';
  return post.mediaUrl || '';
}

function readCache(): FeedCache | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null') as FeedCache | null;
    if (!parsed || !Array.isArray(parsed.posts) || typeof parsed.fetchedAt !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export default function InstagramFeed({ instagramUrl }: { instagramUrl: string }) {
  const [posts, setPosts] = useState<InstagramPost[]>([]);
  const [username, setUsername] = useState('a.t.silver');

  useEffect(() => {
    if (!INSTAGRAM_FEED_URL) return;
    const cached = readCache();
    if (cached && cached.posts.length) {
      setPosts(cached.posts);
      if (cached.username) setUsername(cached.username);
      if (Date.now() - cached.fetchedAt < CACHE_TTL) return;
    }
    const controller = new AbortController();
    fetch(INSTAGRAM_FEED_URL, { signal: controller.signal, cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('instagram feed request failed');
        return response.json();
      })
      .then((data) => {
        const list = Array.isArray(data?.posts) ? (data.posts as InstagramPost[]) : [];
        const visible = list
          .filter((post) => post && post.visibility !== 'hidden' && postImageUrl(post))
          .slice(0, 6);
        const nextUsername = typeof data?.username === 'string' && data.username ? data.username : username;
        setPosts(visible);
        setUsername(nextUsername);
        try {
          const payload: FeedCache = {
            fetchedAt: Date.now(),
            username: nextUsername,
            posts: visible,
          };
          localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
        } catch {
          /* التخزين غير متاح */
        }
      })
      .catch(() => {
        /* تبقى آخر منشورات محفوظة إن وجدت */
      });
    return () => controller.abort();
  }, [username]);

  if (!INSTAGRAM_FEED_URL || !posts.length) return null;

  return (
    <section className="section instagram-feed" id="instagram">
      <Reveal className="section-head bestsellers-head offers-head">
        <div>
          <h2>من إنستغرام</h2>
          <span className="bestsellers-sub">آخر منشوراتنا على @{username}</span>
        </div>
        <a className="link-btn" href={instagramUrl} target="_blank" rel="noreferrer">
          تابعينا على إنستغرام <Instagram size={16} />
        </a>
      </Reveal>
      <Reveal className="instagram-grid" variant="stagger">
        {posts.map((post) => {
          const image = postImageUrl(post);
          const caption = String(post.caption || '').trim();
          const excerpt = caption.length > 90 ? `${caption.slice(0, 90).trimEnd()}…` : caption;
          const alt = String(post.altText || caption || 'منشور من إنستغرام').trim();
          const content = (
            <>
              <img src={image} alt={alt} loading="lazy" />
              {excerpt ? <p className="instagram-caption">{excerpt}</p> : null}
            </>
          );
          return post.permalink ? (
            <a
              className="instagram-card"
              key={post.id}
              href={post.permalink}
              target="_blank"
              rel="noreferrer"
            >
              {content}
            </a>
          ) : (
            <div className="instagram-card" key={post.id}>
              {content}
            </div>
          );
        })}
      </Reveal>
    </section>
  );
}

import { useState } from 'react';
import { categories, pieceCount, type Product } from '../data';
import Reveal from './Reveal';

interface CategoriesProps {
  products: Product[];
  loading: boolean;
  onCategorySelect: (categoryId: string) => void;
}

export default function Categories({
  products,
  loading,
  onCategorySelect,
}: CategoriesProps) {
  const [preview, setPreview] = useState<{ src: string; x: number; y: number } | null>(null);

  const firstImage = (categoryId: string) =>
    products.find((p) => p.category_id === categoryId)?.images[0];

  return (
    <section
      className="section categories"
      id="categories"
      onMouseMove={(e) => {
        if (!preview) return;
        setPreview((p) => (p ? { ...p, x: e.clientX, y: e.clientY } : p));
      }}
      onMouseLeave={() => setPreview(null)}
    >
      <Reveal className="section-head">
        <h2>التصنيفات</h2>
        <button className="link-btn" onClick={() => onCategorySelect('all')}>
          كل القطع
        </button>
      </Reveal>
      <Reveal className="category-grid">
        {categories
          .filter((c) => !loading || products.some((p) => p.category_id === c.id))
          .map((c) => {
            const total = products.filter((p) => p.category_id === c.id).length;
            if (!loading && total === 0) return null;
            const img = firstImage(c.id);
            return (
              <button
                className="category-link"
                key={c.id}
                onClick={() => {
                  setPreview(null);
                  onCategorySelect(c.id);
                }}
                onMouseEnter={() => {
                  if (img && window.matchMedia('(hover: hover)').matches) {
                    setPreview((p) => ({
                      src: img,
                      x: p?.x ?? window.innerWidth / 2,
                      y: p?.y ?? window.innerHeight / 2,
                    }));
                  }
                }}
                onFocus={() => setPreview(null)}
              >
                <span className="category-name">{c.name}</span>
                <span className="category-meta">
                  {loading ? 'جارٍ التحميل' : pieceCount(total)}
                </span>
              </button>
            );
          })}
      </Reveal>
      {preview && (
        <img
          className="category-preview"
          src={preview.src}
          alt=""
          aria-hidden="true"
          style={{ transform: `translate(${preview.x}px, ${preview.y}px)` }}
        />
      )}
    </section>
  );
}

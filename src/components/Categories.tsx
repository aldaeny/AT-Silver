import { ArrowLeft } from 'lucide-react';
import { categories, pieceCount, type Product } from './data';
import Reveal from './components/Reveal';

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
  return (
    <section className="section categories" id="categories">
      <Reveal className="section-head">
        <h2>التصنيفات</h2>
        <button className="link-btn" onClick={() => onCategorySelect('all')}>
          كل القطع <ArrowLeft size={16} />
        </button>
      </Reveal>
      <Reveal className="category-grid">
        {categories.map((c) => {
          const total = products.filter((p) => p.category_id === c.id).length;
          return (
            <button
              className="category-link"
              key={c.id}
              onClick={() => onCategorySelect(c.id)}
            >
              <span className="category-name">{c.name}</span>
              <span className="category-meta">
                {loading ? 'جارٍ التحميل' : pieceCount(total)}
              </span>
              <ArrowLeft size={18} className="category-arrow" />
            </button>
          );
        })}
      </Reveal>
    </section>
  );
}

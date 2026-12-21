import { Heart, Plus } from 'lucide-react';
import { categories, formatIQD } from '../data';
import type { Product } from '../data';

interface ProductCardProps {
  product: Product;
  favorite: boolean;
  onFav: () => void;
  onOpen: () => void;
  onAdd: () => void;
}

export default function ProductCard({
  product: p,
  favorite,
  onFav,
  onOpen,
  onAdd,
}: ProductCardProps) {
  const cat = categories.find((c) => c.id === p.category_id);
  const imageUrl = (product: Product) => product.images?.[0] || '/products/necklace-22.jpg';
  return (
    <article className="product-card">
      <div className="product-media">
        <button className="product-open" onClick={onOpen} aria-label={`عرض تفاصيل ${p.name}`}>
          <img src={imageUrl(p)} alt={p.name} loading="lazy" width={900} height={1200} />
        </button>
        {p.is_new && <span className="badge-new">جديد</span>}
        <button
          className={`fav-btn ${favorite ? 'is-fav' : ''}`}
          aria-pressed={favorite}
          aria-label={favorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
          onClick={onFav}
        >
          <Heart size={18} fill={favorite ? 'currentColor' : 'none'} />
        </button>
        {p.stock_quantity === 0 && <span className="sold-out">نفدت الكمية</span>}
        <button
          className="quick-add"
          disabled={!p.stock_quantity}
          onClick={onAdd}
          aria-label={p.stock_quantity ? `أضيفي ${p.name} إلى الحقيبة` : `${p.name} غير متوفر`}
        >
          <Plus size={19} />
        </button>
      </div>
      <div className="product-info">
        <span className="product-cat">{cat?.name || 'فضة'}</span>
        <h3 className="product-name"><button onClick={onOpen}>{p.name}</button></h3>
        <div className="product-price">
          <span>{formatIQD(p.price_iqd)}</span>
          {p.compare_at_iqd ? <del>{formatIQD(p.compare_at_iqd)}</del> : null}
        </div>
      </div>
    </article>
  );
}

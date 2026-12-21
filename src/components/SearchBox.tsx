import { useState, useEffect, useMemo, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { Product, categories, formatIQD } from '../data';

interface SearchBoxProps {
  products: Product[];
  query: string;
  onQueryChange: (value: string) => void;
  onSelect: (product: Product) => void;
}

export const SearchBox = ({
  products,
  query,
  onQueryChange,
  onSelect,
}: SearchBoxProps) => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, query]);

  useEffect(() => {
    setActive(-1);
    if (!query.trim()) setOpen(false);
  }, [query]);

  useEffect(() => {
    const onOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setActive(-1);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  const choose = (product: Product) => {
    onSelect(product);
    close();
  };

  const showList = open && suggestions.length > 0;

  return (
    <div className="search-wrap" ref={rootRef}>
      <div className="search-box" id="shop-search">
        <Search size={19} aria-hidden="true" />
        <input
          autoFocus
          role="combobox"
          aria-label="البحث في القطع"
          aria-expanded={showList}
          aria-controls={showList ? 'search-suggestions' : undefined}
          aria-autocomplete="list"
          aria-activedescendant={
            active >= 0 && suggestions[active]
              ? `search-suggestion-${suggestions[active].id}`
              : undefined
          }
          placeholder="ابحثي باسم القطعة أو وصفها"
          value={query}
          onFocus={() => setOpen(Boolean(query.trim()))}
          onChange={(e) => {
            onQueryChange(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (!suggestions.length) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActive((index) => (index < suggestions.length - 1 ? index + 1 : 0));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setOpen(true);
              setActive((index) => (index > 0 ? index - 1 : suggestions.length - 1));
            } else if (e.key === 'Enter' && showList && active >= 0 && suggestions[active]) {
              e.preventDefault();
              choose(suggestions[active]);
            } else if (e.key === 'Escape') {
              close();
            }
          }}
        />
        {query && (
          <button
            type="button"
            aria-label="مسح البحث"
            onClick={() => {
              onQueryChange('');
              close();
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>
      {showList && (
        <ul className="search-suggestions" id="search-suggestions" role="listbox" aria-label="اقتراحات البحث">
          {suggestions.map((p, index) => {
            const category = categories.find((c) => c.id === p.category_id) || (p as any).category;
            return (
              <li key={p.id} role="presentation">
                <button
                  id={`search-suggestion-${p.id}`}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  tabIndex={-1}
                  className={`search-suggestion ${index === active ? 'is-active' : ''}`}
                  onClick={() => choose(p)}
                  onMouseEnter={() => setActive(index)}
                >
                  <span className="suggestion-info">
                    <b>{p.name}</b>
                    <small>{category?.name || 'فضة'}</small>
                  </span>
                  <span className="suggestion-price">{formatIQD(p.price_iqd)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

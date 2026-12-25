import { useState, useEffect, useMemo, useRef } from 'react';
import { Search, X, Clock } from 'lucide-react';
import { Product, categories, formatIQD, PRICE_ON_REQUEST, pricesHiddenNow } from '../data';

const RECENT_KEY = 'at-silver-recent-searches';
const RECENT_LIMIT = 5;

function loadRecent(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string').slice(0, RECENT_LIMIT);
  } catch {
    return [];
  }
}

function persistRecent(list: string[]) {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    /* التخزين غير متاح */
  }
}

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
  const [recent, setRecent] = useState<string[]>(loadRecent);
  const rootRef = useRef<HTMLDivElement>(null);
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products.filter((p) => {
      const categoryName = p.category?.name || categories.find((c) => c.id === p.category_id)?.name || '';
      return `${p.name} ${p.description} ${p.sku || ''} ${categoryName}`.toLowerCase().includes(q);
    });
  }, [products, query]);

  const hasQuery = Boolean(query.trim());

  const saveRecent = (phrase: string) => {
    const value = phrase.trim();
    if (!value) return;
    setRecent((list) => {
      const next = [value, ...list.filter((item) => item.toLowerCase() !== value.toLowerCase())];
      const trimmed = next.slice(0, RECENT_LIMIT);
      persistRecent(trimmed);
      return trimmed;
    });
  };

  const removeRecent = (phrase: string) => {
    setRecent((list) => {
      const next = list.filter((item) => item !== phrase);
      persistRecent(next);
      return next;
    });
    setActive(-1);
  };

  const pickRecent = (phrase: string) => {
    saveRecent(phrase);
    onQueryChange(phrase);
    setActive(-1);
    setOpen(true);
  };

  useEffect(() => {
    setActive(-1);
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
    saveRecent(query);
    onSelect(product);
    close();
  };

  const showList = open && hasQuery && suggestions.length > 0;
  const showHistory = open && !hasQuery && recent.length > 0;
  const listId = showList ? 'search-suggestions' : showHistory ? 'search-history' : undefined;

  const submitQuery = () => {
    const value = query.trim();
    if (value) saveRecent(value);
  };

  return (
    <div className="search-wrap" ref={rootRef}>
      <div className="search-box" id="shop-search">
        <Search size={19} aria-hidden="true" />
        <input
          autoFocus
          role="combobox"
          aria-label="البحث في القطع"
          aria-expanded={Boolean(showList || showHistory)}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            active >= 0 && showList && suggestions[active]
              ? `search-suggestion-${suggestions[active].id}`
              : active >= 0 && showHistory && recent[active]
                ? `search-history-${active}`
                : undefined
          }
          placeholder="ابحثي باسم القطعة أو وصفها"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onQueryChange(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (showHistory) {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((index) => (index < recent.length - 1 ? index + 1 : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((index) => (index > 0 ? index - 1 : recent.length - 1));
              } else if (e.key === 'Enter' && active >= 0 && recent[active]) {
                e.preventDefault();
                pickRecent(recent[active]);
              } else if (e.key === 'Escape') {
                close();
              }
              return;
            }
            if (!suggestions.length) {
              if (e.key === 'Enter') {
                submitQuery();
              } else if (e.key === 'Escape') {
                close();
              }
              return;
            }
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
            } else if (e.key === 'Enter') {
              submitQuery();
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
              setActive(-1);
              setOpen(true);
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
                  <span className="suggestion-price">{pricesHiddenNow() ? PRICE_ON_REQUEST : formatIQD(p.price_iqd)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {showHistory && (
        <ul className="search-history" id="search-history" aria-label="آخر عمليات البحث">
          {recent.map((phrase, index) => (
            <li
              key={phrase}
              id={`search-history-${index}`}
              role="option"
              aria-selected={index === active}
              className={`search-history-row ${index === active ? 'is-active' : ''}`}
            >
              <button
                type="button"
                tabIndex={-1}
                className="history-choose"
                onClick={() => pickRecent(phrase)}
                onMouseEnter={() => setActive(index)}
              >
                <Clock size={15} aria-hidden="true" />
                <span>{phrase}</span>
              </button>
              <button
                type="button"
                className="history-clear"
                aria-label={`مسح «${phrase}» من آخر عمليات البحث`}
                onClick={(e) => {
                  e.stopPropagation();
                  removeRecent(phrase);
                }}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

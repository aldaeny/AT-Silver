export type ProductVariant = {
  id: string;
  product_id?: string;
  label: string;
  price_iqd?: number | null;
  stock_quantity: number;
  sort_order?: number | null;
  is_active?: boolean | null;
};

type VariantCarrier = { variants?: ProductVariant[] | null };

/** خيارات المنتج المفعّلة مرتبة كما حددتها الإدارة. */
export function activeVariants(product: VariantCarrier | null | undefined): ProductVariant[] {
  return (product?.variants || [])
    .filter((variant) => variant && variant.is_active !== false && String(variant.label || '').trim() !== '')
    .slice()
    .sort(
      (a, b) =>
        (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0) ||
        String(a.label).localeCompare(String(b.label), 'ar-IQ', { numeric: true }),
    );
}

export const lineKeyFor = (productId: string, variantId?: string | null) =>
  `${productId}::${variantId || ''}`;

export const lineUnitPrice = (line: {
  product: { price_iqd: number };
  variant?: { price_iqd?: number | null } | null;
}) => Number(line.variant?.price_iqd ?? line.product.price_iqd) || 0;

export const lineStockLimit = (line: {
  product: { stock_quantity: number };
  variant?: { stock_quantity?: number } | null;
}) =>
  line.variant
    ? Math.max(0, Number(line.variant.stock_quantity) || 0)
    : Math.max(0, Number(line.product.stock_quantity) || 0);

import { useState, useEffect } from 'react';
import { CartLine } from '../types';
import { Product } from '../data';

export const useCart = () => {
  const [cart, setCart] = useState<CartLine[]>(() => {
    try {
        return JSON.parse(localStorage.getItem('ats-cart') || '[]');
    } catch {
        return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('ats-cart', JSON.stringify(cart));
  }, [cart]);

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) => (item.product.id === product.id ? { ...item, qty: item.qty + 1 } : item));
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const updateQty = (productId: string, qty: number) => {
     setCart((prev) => prev.map(item => item.product.id === productId ? {...item, qty} : item));
  }

  return { cart, addToCart, removeFromCart, updateQty };
};

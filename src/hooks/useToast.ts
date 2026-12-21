import { useState, useCallback } from 'react';
import { Toast } from '../types';

export const useToast = () => {
  const [toast, setToast] = useState<Toast | null>(null);

  const showToast = useCallback((text: string, kind: 'ok' | 'error' = 'ok') => {
    setToast({ text, kind });
    setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  return { toast, showToast };
};

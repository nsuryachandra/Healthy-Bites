import { useQuery } from '@tanstack/react-query';
import { fetchPublicProducts, fetchProductBySlug } from '@/services/productsService';
import { fetchPublicBusinessSettings } from '@/services/settingsService';

export function usePublicProducts() {
  return useQuery({
    queryKey: ['public-products'],
    queryFn: fetchPublicProducts,
    staleTime: 1000 * 60 * 5,
  });
}

export function useProductBySlug(slug) {
  return useQuery({
    queryKey: ['public-product', slug],
    queryFn: () => fetchProductBySlug(slug),
    enabled: Boolean(slug),
    staleTime: 1000 * 60 * 5,
  });
}

export function usePublicBusinessSettings() {
  return useQuery({
    queryKey: ['public-business-settings'],
    queryFn: fetchPublicBusinessSettings,
    staleTime: 1000 * 60 * 5,
  });
}

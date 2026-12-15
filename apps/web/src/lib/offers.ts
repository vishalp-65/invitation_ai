'use client';

import { EMPTY_DESIGN_VISIBILITY, PRODUCTS, priceProducts, type ActiveOffersDto, type DesignVisibilityDto, type PricedProduct, type PricedProducts, type ProductCode } from '@cardai/shared';
import { useQuery } from '@tanstack/react-query';
import { qk } from '@/lib/hooks';
import { api } from './api';

const FALLBACK: ActiveOffersDto = { products: priceProducts({}, null), sale: null, announcements: [], designs: EMPTY_DESIGN_VISIBILITY };

/** Live prices (admin edits + running sale) and banners. Falls back to the prices in code. */
export function useOffers() {
  return useQuery({
    queryKey: qk.offers,
    queryFn: () => api<ActiveOffersDto>('/offers/active'),
    staleTime: 60_000,
    placeholderData: FALLBACK,
    // Prices in code stand in while the API is unreachable: no retry storm on every page.
    retry: false,
    retryOnMount: false,
  });
}

export function usePrice(code: ProductCode): PricedProduct {
  const { data } = useOffers();
  return data?.products[code] ?? { ...PRODUCTS[code], basePricePaise: PRODUCTS[code].pricePaise };
}

export function useProducts(): PricedProducts {
  return (useOffers().data ?? FALLBACK).products;
}

/** Name of any plan code (built-in or admin-made), falling back to the code for deleted plans. */
export function usePlanName(): (code: string) => string {
  const products = useProducts();
  return (code) => products[code]?.name ?? (PRODUCTS as Record<string, { name: string } | undefined>)[code]?.name ?? code;
}

/** Which demo templates / design packs an admin has hidden or featured. Same cached request as prices. */
export function useDesignVisibility(): DesignVisibilityDto {
  return useOffers().data?.designs ?? EMPTY_DESIGN_VISIBILITY;
}

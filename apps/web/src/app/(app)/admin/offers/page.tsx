'use client';

import { useState } from 'react';
import { PageHeader, Segmented } from '@/features/admin/ui';
import { Banners } from '@/features/admin/offers/banners';
import { Coupons } from '@/features/admin/offers/coupons';
import { Plans } from '@/features/admin/offers/plans';
import { Sales } from '@/features/admin/offers/sales';

type Tab = 'plans' | 'coupons' | 'sales' | 'banners';

export default function AdminOffersPage() {
  const [tab, setTab] = useState<Tab>('plans');
  return (
    <>
      <PageHeader title="Plans & offers" description="Edit plans (price, wording, on or off sale), launch coupon codes and sitewide sales, and schedule banners. Changes go live within a minute." />
      <div className="mb-5">
        <Segmented
          value={tab}
          onChange={setTab}
          label="Offer type"
          options={[
            { value: 'plans', label: 'Plans' },
            { value: 'coupons', label: 'Coupon codes' },
            { value: 'sales', label: 'Sitewide sales' },
            { value: 'banners', label: 'Banners' },
          ]}
        />
      </div>
      {tab === 'coupons' && <Coupons />}
      {tab === 'sales' && <Sales />}
      {tab === 'banners' && <Banners />}
      {tab === 'plans' && <Plans />}
    </>
  );
}

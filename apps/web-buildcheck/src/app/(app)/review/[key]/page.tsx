import type { Metadata } from 'next';
import { ReviewPage } from '@/features/review/review-page';
import { PRIVATE_ROBOTS } from '@/lib/viewport';

export const metadata: Metadata = { title: 'Review the invitation', robots: PRIVATE_ROBOTS };

/** Family review link: /review/<key>. No sign-in; the key is the only secret. */
export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return <ReviewPage reviewKey={key} />;
}

import { notFound } from 'next/navigation';
import { BuilderHarness } from './harness';

/** Internal QA page: the website builder against a stubbed API (no backend needed). `?d=<design>` picks a design. Not available in production. */
export default function DevBuilder() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <BuilderHarness />;
}

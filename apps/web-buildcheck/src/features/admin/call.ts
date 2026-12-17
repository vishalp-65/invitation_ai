import { toast } from 'sonner';
import { ApiError } from '@/lib/api';

/** Runs an admin action with a toast for the outcome; rethrows, so the caller stops on failure. */
export async function call<T>(p: Promise<T>, ok?: string): Promise<T> {
  try {
    const r = await p;
    if (ok) toast.success(ok);
    return r;
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Something went wrong');
    throw e;
  }
}

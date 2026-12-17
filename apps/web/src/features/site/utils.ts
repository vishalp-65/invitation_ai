'use client';

import { useEffect, useState } from 'react';
import type { SiteT } from './words';

/**
 * POSTs JSON to a public (no sign-in) endpoint and returns the JSON reply. Throws an Error with
 * the API's own message on a non-2xx reply, and a readable one when the network drops (guests are
 * often on patchy mobile data), so callers can always leave their "sending…" state.
 */
export async function postJson<T>(url: string, body: unknown, fallbackError = 'Something went wrong'): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw networkError();
  }
  const json = (await res.json().catch(() => ({}))) as T & { message?: string };
  if (!res.ok) throw Object.assign(new Error(json.message ?? fallbackError), { status: res.status });
  return json;
}

export const networkError = () => Object.assign(new Error('No connection. Check your internet and try again.'), { name: 'NetworkError' });

/**
 * The API's refusals a guest can run into, in their language. Keyed by the API's English message,
 * so one that is reworded or new there still shows, in English.
 */
function refusal(message: string, t: SiteT): string {
  switch (message) {
    case 'RSVP is not enabled for this invitation':
    case 'The RSVP deadline has passed':
      return t('Replies are closed', 'जवाब देने का समय समाप्त');
    case 'Please enter your mobile number':
    case 'Enter a valid mobile number':
      return t('Enter a valid mobile number.', 'सही मोबाइल नंबर लिखें।');
    case 'This number already replied under another name. Use your personal invite link to change it.':
      return t('This number already replied under another name. Use your personal invite link to change it.', 'इस नंबर से किसी और नाम पर जवाब आ चुका है। बदलने के लिए अपना निजी निमंत्रण लिंक खोलें।');
    case 'The invitation has changed. Please open the link again.':
      return t('The invitation has changed. Please open the link again.', 'निमंत्रण में बदलाव हुआ है। कृपया लिंक फिर से खोलें।');
    case 'Someone has already picked this gift. Please choose another.':
      return t('Someone already picked this gift.', 'यह उपहार कोई और चुन चुका है।');
    case 'This gift is no longer on the list':
      return t('This gift is no longer on the list.', 'यह उपहार अब सूची में नहीं है।');
    case 'The album is full':
      return t('The album is full.', 'एल्बम भर चुका है।');
    case 'The guest album is not open':
    case 'Wishes are not open on this invitation':
    case 'Gifts are not open on this invitation':
      return t('This is closed now.', 'यह अब बंद है।');
    case 'This invitation website is no longer online':
      return t('This invitation is no longer online', 'यह निमंत्रण अब ऑनलाइन नहीं है');
    case 'Too many wrong passwords for this invitation. Please try again in an hour.':
      return t('Too many wrong passwords. Please try again in an hour.', 'कई बार गलत पासवर्ड डाला गया। एक घंटे बाद फिर कोशिश करें।');
    case 'Too many requests, please try again shortly':
      return t('Too many tries. Please wait a little and try again.', 'बहुत बार कोशिश हुई। थोड़ा रुककर फिर कोशिश करें।');
    case 'Something went wrong':
    case 'Something went wrong. Please try again.':
      return t('Something went wrong. Please try again.', 'कुछ गड़बड़ हुई। फिर कोशिश करें।');
    default:
      return message;
  }
}

/** What went wrong, for the guest, in their language where we have the words. */
export function guestError(err: unknown, t: SiteT): string {
  if ((err as Error).name === 'NetworkError') return t('No connection. Check your internet and try again.', 'इंटरनेट कनेक्शन नहीं है। फिर कोशिश करें।');
  return refusal((err as Error).message, t);
}

/** Google Maps search link for a venue name / address. */
export const mapsUrl = (q: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

/**
 * Days / hours / minutes / seconds until `target`, ticking every second; null once it has passed.
 * Starts on the client only, so the server and client never disagree about the clock.
 */
export function useCountdown(target: string | undefined) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (!target || now === null) return null;
  const diff = new Date(target).getTime() - now;
  if (diff <= 0) return null;
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff / 3600000) % 24),
    minutes: Math.floor((diff / 60000) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

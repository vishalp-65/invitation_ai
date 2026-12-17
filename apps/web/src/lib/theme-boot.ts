/**
 * Theme constants shared by the boot script (inlined in <head> by the server) and `lib/theme.tsx`.
 * Kept out of theme.tsx because that module is 'use client': imported by a server component, its
 * exports are client references, not values. The boot script then reached the browser as a
 * reference too, so hydrating <head> had to wait for theme.tsx's chunk; when it wasn't loaded yet,
 * React suspended inside <head> and hydration of <body> failed (React error #418 on /templates).
 */
export const THEME_KEY = 'cardai-theme';
/** Guest-facing invitation sites keep their own designed look; everything else follows the theme. */
export const LIGHT_ONLY = /^\/i\/|^\/preview\//;

/**
 * Runs in <head> before first paint so there's no light flash on dark devices.
 * Kept tiny and dependency-free; mirrors `resolve()` in lib/theme.tsx. Guest pages are also known by
 * their `guest-ui` class: a short link (`/<name>`, `/s/<code>`) shows an invitation at any path.
 */
export const THEME_BOOT_SCRIPT = `(()=>{try{var p=localStorage.getItem('${THEME_KEY}')||'system';var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);if(${LIGHT_ONLY}.test(location.pathname)||document.documentElement.classList.contains('guest-ui'))d=false;document.documentElement.dataset.theme=d?'dark':'light';if(localStorage.getItem('cardai-sidebar')==='collapsed')document.documentElement.dataset.sidebar='collapsed'}catch(e){}})()`;

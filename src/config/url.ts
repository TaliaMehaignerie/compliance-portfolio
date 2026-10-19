import { base } from './site.ts';

// Builds every internal URL from `base`. Never hard-code a root-relative link.
//   url('/')          -> `${base}`
//   url('/about/')    -> `${base}about/`
//   url('#contact')   -> `${base}#contact`
//   url('/about/#x')  -> `${base}about/#x`
export function url(path = '/'): string {
  const hashAt = path.indexOf('#');
  const hash = hashAt === -1 ? '' : path.slice(hashAt);
  const pathname = (hashAt === -1 ? path : path.slice(0, hashAt)).replace(/^\/+/, '');
  const lastSegment = pathname.split('/').pop() ?? '';
  const needsSlash = pathname !== '' && !pathname.endsWith('/') && !lastSegment.includes('.');
  return `${base}${pathname}${needsSlash ? '/' : ''}${hash}`;
}

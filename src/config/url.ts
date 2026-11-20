import { base } from './site.ts';

// Builds every internal URL from `base`. Never hard-code a root-relative link.
//   url('/')          -> `${base}`
//   url('/compliance/') -> `${base}compliance/`
//   url('#contact')   -> `${base}#contact`
//   url('/compliance/#x') -> `${base}compliance/#x`
export function url(path = '/'): string {
  const hashAt = path.indexOf('#');
  const hash = hashAt === -1 ? '' : path.slice(hashAt);
  const pathname = (hashAt === -1 ? path : path.slice(0, hashAt)).replace(/^\/+/, '');
  const lastSegment = pathname.split('/').pop() ?? '';
  const needsSlash = pathname !== '' && !pathname.endsWith('/') && !lastSegment.includes('.');
  return `${base}${pathname}${needsSlash ? '/' : ''}${hash}`;
}

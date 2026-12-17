export function canonicalPath(path, routes, aliases = {}) {
  const candidates = [aliases[path], path.replace(/\/index\.html$/, '/'), `${path}/`];
  return candidates.find(candidate => candidate && routes.has(candidate)) ?? path;
}

export function canonicalRedirect(url, origin, routes, aliases, { normalizeOrigin = true } = {}) {
  const canonical = new URL(origin);
  const path = canonicalPath(url.pathname, routes, aliases);
  if (path === url.pathname && (!normalizeOrigin || url.origin === canonical.origin)) return null;
  // Assign the pathname separately so a doubled leading slash cannot change the host.
  const target = normalizeOrigin ? canonical : new URL(url.origin);
  target.pathname = path;
  target.search = url.search;
  return target.href;
}

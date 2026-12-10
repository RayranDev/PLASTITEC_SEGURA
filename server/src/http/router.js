// Minimal route table. Access control is declared per route and enforced in one place (see app.js).

/** Each route is [method, pattern, access, handler]; access is 'public', 'user' or 'admin'. */
export function createRouter(routes) {
  const table = routes.map(([method, pattern, access, handler]) => ({
    method,
    access,
    handler,
    regex: new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>\\d{1,12})')}$`),
  }));

  return function match(method, pathname) {
    const wanted = method === 'HEAD' ? 'GET' : method;
    let pathExists = false;
    for (const route of table) {
      const found = route.regex.exec(pathname);
      if (!found) continue;
      pathExists = true;
      if (route.method === wanted) return { route, params: { ...found.groups } };
    }
    return { pathExists };
  };
}

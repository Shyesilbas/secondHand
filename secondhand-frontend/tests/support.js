import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/**
 * Runs the app's own modules in plain Node: Vite compiles them, React renders into a stand-in DOM node and
 * every request is replaced with `stub`. No browser, no test framework, no network.
 */
const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(join(root, 'package.json'));
const importFile = (path) => import(pathToFileURL(path));

const storage = () => {
  const values = new Map([['i18nextLng', 'tr']]);
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
};
const noop = () => {};
const documentStub = {
  nodeType: 9,
  nodeName: '#document',
  documentElement: { lang: '' },
  body: {},
  cookie: '',
  activeElement: null,
  ownerDocument: null,
  defaultView: globalThis,
  addEventListener: noop,
  removeEventListener: noop,
  querySelector: () => null,
  createElement: () => ({ style: {}, setAttribute: noop }),
};
Object.assign(globalThis, {
  window: globalThis,
  document: documentStub,
  localStorage: storage(),
  sessionStorage: storage(),
  location: new URL('http://localhost/'),
  addEventListener: noop,
  removeEventListener: noop,
  matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }),
  HTMLIFrameElement: class {},
  IS_REACT_ACT_ENVIRONMENT: true,
});
const container = () => ({
  nodeType: 1,
  nodeName: 'DIV',
  tagName: 'DIV',
  namespaceURI: 'http://www.w3.org/1999/xhtml',
  ownerDocument: documentStub,
  addEventListener: noop,
  removeEventListener: noop,
  appendChild: noop,
  removeChild: noop,
  firstChild: null,
  lastChild: null,
  textContent: '',
});

const { createServer } = await import('vite');
const cacheDir = mkdtempSync(join(tmpdir(), 'frontend-tests-'));
const routerFile = join(root, 'node_modules/react-router/dist/development/index.mjs');
const server = await createServer({
  root,
  cacheDir,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
  // One copy of the router, so the app and the test share its context.
  resolve: { alias: { 'react-router-dom': routerFile } },
});

/** Loads `src/<path>` as the app would. */
export const load = (path) => server.ssrLoadModule(`/src/${path}`);
export const closeApp = async () => {
  await server.close();
  rmSync(cacheDir, { recursive: true, force: true });
};

// Nothing leaves the process: a request without a `stub` fails as if the network were down.
const offline = (config) => Promise.reject(Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK', config }));
(await import('axios')).default.defaults.adapter = offline;
(await load('common/services/api/config.js')).default.defaults.adapter = offline;
Object.assign((await load('common/utils/logger.js')).logger, { debug: noop, info: noop, warn: noop, error: noop });

await (await load('i18n.js')).default.changeLanguage('tr');

const React = (await importFile(require.resolve('react'))).default;
const { createRoot } = (await importFile(require.resolve('react-dom/client'))).default;
const { renderToString } = (await importFile(require.resolve('react-dom/server'))).default;
const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
const { MemoryRouter, Route, Routes } = await server.ssrLoadModule(routerFile);
const { AuthContext } = await load('auth/AuthContext.jsx');
const { NotificationContext } = await load('notification/NotificationContext.jsx');
const h = React.createElement;

export const USER = { id: '1', name: 'Deniz', surname: 'Aksoy', email: 'deniz@example.com' };

const withApp = (element, { queryClient, notification, user, path = '/', pattern = '*' }) => {
  const auth = { user, isAuthenticated: Boolean(user) };
  return h(
    QueryClientProvider,
    { client: queryClient },
    h(
      MemoryRouter,
      { initialEntries: [path] },
      h(
        AuthContext.Provider,
        { value: { ...auth, state: auth, authState: auth } },
        h(NotificationContext.Provider, { value: notification }, h(Routes, null, h(Route, { path: pattern, element }))),
      ),
    ),
  );
};
const newClient = (data) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { networkMode: 'always' } },
  });
  data.forEach(([key, value]) => queryClient.setQueryData(key, value));
  return queryClient;
};

/** Visible text of `Component`; `data` is a list of [queryKey, value] the cache starts with. */
export const renderText = (Component, props, { data = [], user = USER, ...route } = {}) => {
  const notification = { showSuccess: noop, showError: noop, showConfirmation: noop };
  const html = renderToString(
    withApp(h(Component, props), { queryClient: newClient(data), notification, user, ...route }),
  );
  return html
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]+>/g, '|')
    .replace(/\|+/g, '|');
};

/**
 * Mounts a hook. `result()` is what it returned last, `messages` the toasts, `refreshed` the invalidated roots,
 * `run(fn)` performs one user action and waits until its requests settle.
 */
export const mountHook = async (useHook, { data = [], user = USER } = {}) => {
  const queryClient = newClient(data);
  const refreshed = new Set();
  queryClient.invalidateQueries = ({ queryKey }) => {
    refreshed.add(queryKey[0]);
    return Promise.resolve();
  };
  const messages = [];
  const notification = {
    showSuccess: (title, message) => messages.push({ type: 'success', text: message ?? title }),
    showError: (title, message) => messages.push({ type: 'error', text: message ?? title }),
    showInfo: noop,
    showConfirmation: (title, message, onConfirm) => onConfirm(),
  };
  let current;
  const Probe = () => {
    current = useHook();
    return null;
  };
  const reactRoot = createRoot(container());
  const act = (fn) => React.act(fn);
  await act(async () => reactRoot.render(withApp(h(Probe), { queryClient, notification, user })));
  return {
    result: () => current,
    messages,
    refreshed,
    run: (action) =>
      act(async () => {
        await action(current);
        await new Promise((resolve) => setTimeout(resolve, 40));
      }),
    unmount: async () => {
      await act(async () => reactRoot.unmount());
      queryClient.clear();
    },
  };
};

/** Replaces `service[method]`; returns the list of argument lists it was called with. */
export const stub = (service, method, answer) => {
  const calls = [];
  service[method] = async (...args) => {
    calls.push(args);
    await new Promise((resolve) => setTimeout(resolve, 5));
    return answer(...args);
  };
  return calls;
};
/** An answer like the backend's error body. */
export const reject = (message) => () =>
  Promise.reject(Object.assign(new Error(message), { response: { status: 400, data: { error: 'X', message } } }));

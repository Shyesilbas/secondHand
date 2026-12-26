/**
 * Centralized logger utility.
 * The only place that writes to the console (ESLint `no-console`). In production only `warn` is printed;
 * `debug`, `info` and `error` are development output, because the user already sees the error on screen.
 */

const isDev = import.meta.env.DEV;

export const logger = {
  debug: (...args) => {
    if (isDev) console.debug(...args);
  },
  info: (...args) => {
    if (isDev) console.info(...args);
  },
  warn: (...args) => {
    console.warn(...args);
  },
  error: (...args) => {
    if (isDev) console.error(...args);
  },
};

export default logger;

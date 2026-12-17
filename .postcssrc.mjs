/**
 * Drops the `.woff` fallback from each @font-face (the fontsource CSS lists `.woff2` and `.woff`), so
 * the package ships only `.woff2`. Every browser the app supports reads `.woff2`.
 */
const dropWoffFallback = {
  postcssPlugin: 'drop-woff-fallback',
  AtRule: {
    'font-face': (rule) => {
      rule.walkDecls('src', (decl) => {
        decl.value = decl.value
          .split(/,(?![^(]*\))/)
          .filter((part) => !/\.woff\b(?!2)/.test(part))
          .join(',');
      });
    },
  },
};

export default {
  plugins: [dropWoffFallback],
};

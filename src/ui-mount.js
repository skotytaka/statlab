/* STSIM: mount every exercise and free Stata window once all parts are loaded */
if (window.addEventListener) window.addEventListener('hashchange', goHash);
S.ui = { Win: Win, Ex: Ex, mountAll: mountAll, waysHtml: waysHtml };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll); else mountAll();

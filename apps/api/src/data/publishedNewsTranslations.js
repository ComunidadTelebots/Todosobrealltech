export const newsLocales = Object.freeze({
  es: { name: 'Español', locale: 'es_ES', source: 'Fuente', editor: 'Edición', back: 'Leer el original en español', related: 'Artículos relacionados', languages: 'Idiomas' },
  ca: { name: 'Català', locale: 'ca_ES', source: 'Font', editor: 'Edició', back: 'Llegir l’original en castellà', related: 'Articles relacionats', languages: 'Idiomes' },
  gl: { name: 'Galego', locale: 'gl_ES', source: 'Fonte', editor: 'Edición', back: 'Ler o orixinal en castelán', related: 'Artigos relacionados', languages: 'Idiomas' },
  it: { name: 'Italiano', locale: 'it_IT', source: 'Fonte', editor: 'A cura di', back: 'Leggi l’originale in spagnolo', related: 'Articoli correlati', languages: 'Lingue' },
  en: { name: 'English', locale: 'en_GB', source: 'Source', editor: 'Editor', back: 'Read the Spanish original', related: 'Related articles', languages: 'Languages' },
});
const editorial = {
  'apple-ios-27-airpods-google-cast': {
    ca: {title: 'Apple prepara un nou tauler per als AirPods a iOS 27 i suport per a Google Cast', bodyParas: ['Apple treballa en un redisseny dels controls dels AirPods per a iOS 27. Segons la notícia original, la companyia també vol afegir compatibilitat amb tecnologies de transmissió de tercers com Google Cast.', 'La mateixa informació apunta a millores en Genmoji i en la generació d’imatges. En el moment de la publicació, les funcions encara estaven en desenvolupament.']},
    gl: {title: 'Apple prepara un novo panel para os AirPods en iOS 27 e compatibilidade con Google Cast', bodyParas: ['Apple traballa nun redeseño dos controis dos AirPods para iOS 27. Segundo a noticia orixinal, a compañía tamén quere engadir compatibilidade con tecnoloxías de transmisión de terceiros como Google Cast.', 'A mesma información apunta a melloras en Genmoji e na xeración de imaxes. No momento da publicación, as funcións aínda estaban en desenvolvemento.']},
    it: {title: 'Apple prepara nuovi controlli per gli AirPods e il supporto per Google Cast in iOS 27', bodyParas: ['Apple sta riprogettando i controlli degli AirPods per iOS 27. Secondo la notizia originale, l’azienda prevede anche di supportare tecnologie di trasmissione di terze parti come Google Cast.', 'La notizia segnala anche miglioramenti a Genmoji e alla generazione di immagini. Al momento della pubblicazione, le funzioni erano ancora in sviluppo.']},
    en: {title: 'Apple is preparing new AirPods controls and Google Cast support for iOS 27', bodyParas: ['Apple is working on redesigned AirPods controls for iOS 27. According to the original report, the company also plans to support third-party casting technologies such as Google Cast.', 'The report also points to improvements in Genmoji and image generation. The features were still in development at the time of the report.']},
  },
};
export const translationsFor = slug => Object.hasOwn(editorial, slug) ? editorial[slug] : {};

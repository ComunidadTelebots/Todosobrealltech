import React from 'react';

// Only the public, approved first-party entries from the existing community catalogue.
const entries = [["TodoSobreAllTech", "channel", "https://t.me/TodoSobreAllTech"], ["Comunidad TeleBots", "channel", "https://t.me/comunidadtelebots"], ["Resistencia a la Censura", "channel", "https://t.me/resistencia_censura"], ["Todo Sobre Gameplays", "channel", "https://t.me/TodoSobreGameplaysCanal"]];

export default function CommunitySuggestions() {
  return <section aria-label="Sugerencias de la comunidad" style={{padding: '1em', margin: '1em 0', border: '1px solid currentColor', borderRadius: 8}}>
    <h2 style={{fontSize: '1.05em', overflowWrap: 'anywhere'}}>Grupos y canales sugeridos</h2>
    <ul style={{paddingInlineStart: '1.2em'}}>
      {entries.map(([title, type, url]) => <li key={url} style={{paddingBlock: '0.25em', overflowWrap: 'anywhere'}}>
        <a href={url}>{title}</a> <small>({type === 'group' ? 'grupo' : 'canal'})</small>
      </li>)}
    </ul>
  </section>;
}

// One small line icon per idea, and one colour per group of tools.
const D = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', make: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9', studio: 'M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z',
  apps: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', work: 'M4 5h16v14H4zM10 9l5 3-5 3z', stories: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zm0 0v14',
  tools: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', mail: 'M4 6h16v12H4zM4 7l8 6 8-6', code: 'M9 7l-5 5 5 5M15 7l5 5-5 5', search: 'M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.5L20 20', plus: 'M12 5v14M5 12h14', menu: 'M4 8h16M4 16h16', close: 'M6 6l12 12M18 6L6 18',
  Video: 'M4 6h11v12H4zM15 11l5-3v8l-5-3', Pictures: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01', PDF: 'M7 3h7l4 4v14H7zM14 3v4h4M10 13h5M10 17h5', Text: 'M5 6h14M12 6v13M9 19h6', Handy: 'M13 3L6 13h5l-1 8 7-10h-5z',
};
export const svg = (name) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${D[name]}"/></svg>`;
export const icon = (name) => { const t = document.createElement('template'); t.innerHTML = svg(name); return t.content.firstChild; };
export const badge = (cat) => { const i = document.createElement('i'); i.className = `sq sq--${cat}`; i.append(icon(cat)); return i; };

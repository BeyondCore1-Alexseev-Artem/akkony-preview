const paths = {
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>', grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  search:'<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/>', pin:'<path d="M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  heart:'<path d="M20.8 5a5 5 0 0 0-7.1 0L12 6.7 10.3 5a5 5 0 0 0-7.1 7.1l1.7 1.7L12 21l8.8-8.9a5 5 0 0 0 0-7.1Z"/>',
  cart:'<path d="M3 4h3l3 11h9.5l2.5-8H7"/><circle cx="10" cy="19.5" r="1"/><circle cx="18" cy="19.5" r="1"/>',
  user:'<circle cx="12" cy="8" r="3.3"/><path d="M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/>',
  wallet:'<path d="M19 7V5a1 1 0 0 0-1.3-1L5 7m0 0h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><path d="M21 12h-5a2 2 0 0 0 0 4h5"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  moon:'<path d="M20.9 14.8A9.2 9.2 0 0 1 9.2 3.1a9.3 9.3 0 1 0 11.7 11.7Z"/>', chevron:'<path d="m7 10 5 5 5-5"/>',
  bolt:'<path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z"/>',
  headphones:'<path d="M4 14v-3a8 8 0 0 1 16 0v3M4 13h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 1-2Zm16 0h-2a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-1-2Z"/>',
  shirt:'<path d="m8 4 4 2 4-2 5 3-2 5-3-1v9H8v-9l-3 1-2-5 5-3Z"/>',
  shoe:'<path d="M3 12c2 2 4 1 5-2l1-3 5 4c2 2 3 2 5 3l2 1v4H3v-7Zm9-1-1 2m4 0-1 2"/>',
  bag:'<path d="M5 8h14l2 13H3L5 8Zm4 2V6a3 3 0 1 1 6 0v4"/>',
  lamp:'<path d="m7 4-4 10h18L17 4H7Zm5 10v6m-4 0h8"/>',
  activity:'<path d="M3 12h5l3-7 3 14 2-7h5"/>',
  home:'<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z"/>',
  star:'<path d="m12 2 3 6.3 7 .9-5 4.9 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-4.9 7-.9Z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>', close:'<path d="m6 6 12 12M18 6 6 18"/>',
  box:'<path d="M4 6h16l1 3v11H3V9l1-3Zm-1 3h18m-12 5h6"/>',
  store:'<path d="M3 9h18l-2-5H5L3 9Zm1 3v8h16v-8M9 20v-6h6v6M3 9v1a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0V9"/>',
  sliders:'<path d="M4 7h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="var(--panel)"/><circle cx="16" cy="17" r="2" fill="var(--panel)"/>',
  check:'<path d="m4 12 5 5L20 6"/>', truck:'<path d="M2 5h13v13H2V5Zm13 5h4l3 4v4h-7"/><circle cx="6" cy="18" r="2" fill="var(--panel)"/><circle cx="18" cy="18" r="2" fill="var(--panel)"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1"/><path d="m3 17 6-5 4 4 3-3 5 5"/>',
  history:'<path d="M3 12a9 9 0 1 1 3 7m-3-7V6m0 6h6m3-5v5l3 2"/>',
  share:'<path d="M12 15V3m-4 4 4-4 4 4M6 10H4v11h16V10h-2"/>',
  expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  back:'<path d="m14 6-6 6 6 6"/>',
  edit:'<path d="m15 5 4 4M4 20l5-1L21 7l-4-4L5 15l-1 5Z"/>'
};
export function icon(name, size = 22) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? ''}</svg>`;
}

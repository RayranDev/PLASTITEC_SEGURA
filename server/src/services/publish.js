// What a visitor may see: no drafts, no editorial notes, no panel state.

/** Before the launch only the teaser and reporting pages exist, so nothing else leaves the server. */
function teaserView(content) {
  return {
    news: [],
    routes: [],
    areas: [],
    poli: { bubble: false, greeting: '', tips: [] },
    report: content.report,
    sgsi: { daruma: '', docs: '', sections: [] },
    // The header and the reporting page show the season icon.
    images: content.images.filter((i) => i.group === 'icon' && !i.file.startsWith('uploads/')),
    campaign: content.campaign,
    season: content.season,
    seasonV: content.seasonV,
    palette: content.palette,
    contentV: content.contentV,
  };
}

export function publicView(content) {
  if (content.campaign === 'teaser') return teaserView(content);
  const news = content.news.filter((n) => n.pub);
  const routes = content.routes.filter((r) => r.pub);
  const areas = content.areas.filter((a) => a.pub);
  const usedImages = new Set([...news, ...routes, ...areas].map((item) => item.img));
  return {
    news,
    routes,
    areas,
    poli: content.poli,
    report: content.report,
    sgsi: {
      daruma: content.sgsi.daruma,
      docs: content.sgsi.docs,
      sections: content.sgsi.sections.filter((s) => s.pub && s.body.trim()).map((s) => ({ ...s, hint: '' })),
    },
    images: content.images.filter((i) => !i.file.startsWith('uploads/') || usedImages.has(i.id)),
    campaign: content.campaign,
    season: content.season,
    seasonV: content.seasonV,
    palette: content.palette,
    contentV: content.contentV,
  };
}

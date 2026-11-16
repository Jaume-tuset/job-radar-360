-- JOB RADAR 360 — 0004: castings/figuración y nuevas fuentes remotas.
alter type offer_category add value if not exists 'casting';

insert into sources (id, name, kind, terms) values
  ('castings', 'Castings y figuración (noticias)', 'api', 'Google News RSS: convocatorias de figuración publicadas por medios. Enlaza al artículo original.'),
  ('weworkremotely', 'We Work Remotely', 'api', 'Feeds RSS públicos por categoría. Enlazar a la oferta original.'),
  ('workingnomads', 'Working Nomads', 'api', 'API pública de ofertas expuestas. Enlazar a la oferta original.')
on conflict (id) do nothing;

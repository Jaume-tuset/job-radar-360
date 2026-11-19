-- JOB RADAR 360 — 0005: fecha límite de las ofertas. Las caducadas salen de los paneles.
alter table offers add column if not exists expires_at timestamptz;
create index if not exists offers_expires_idx on offers (expires_at) where status in ('activa', 'no_verificada');

-- Relleno para ofertas ya guardadas: publicación (o detección) + vida máxima (30 días; castings 14).
update offers set expires_at = coalesce(published_at, detected_at) + case when source_id = 'castings' then interval '14 days' else interval '30 days' end
where expires_at is null;

update offers set status = 'expirada', closed_at = now()
where status in ('activa', 'no_verificada') and expires_at < now();

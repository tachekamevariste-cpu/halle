insert into categories (id, name)
select v.id, v.name
from (
  values
    ('cat-papier', 'Papiers'),
    ('cat-encres', 'Encres'),
    ('cat-grand-format', 'Grands formats'),
    ('cat-textile', 'Textile et DTF'),
    ('cat-finition', 'Finition'),
    ('cat-finis', 'Supports finis')
) as v(id, name)
where not exists (
  select 1 from categories c where c.id = v.id or lower(c.name) = lower(v.name)
);

insert into articles (id, reference, name, unit, threshold, active, category_id)
select v.id, v.reference, v.name, v.unit, v.threshold, true, v.category_id
from (
  values
    ('art-pap-a4', 'PAP-A4-80', 'Papier A4 80 g', 'rame', 5::numeric, 'cat-papier'),
    ('art-pap-a3', 'PAP-A3-300', 'Papier couché A3 300 g', 'feuille', 50::numeric, 'cat-papier'),
    ('art-enc-cmjn', 'ENC-CMJN', 'Encre CMJN', 'litre', 2::numeric, 'cat-encres'),
    ('art-bac-510', 'BAC-510', 'Bâche PVC 510 g', 'm2', 20::numeric, 'cat-grand-format'),
    ('art-vin-adh', 'VIN-ADH', 'Vinyle adhésif', 'm2', 10::numeric, 'cat-grand-format'),
    ('art-dtf-film', 'DTF-FILM', 'Film DTF', 'metre', 15::numeric, 'cat-textile'),
    ('art-tex-tee', 'TEX-TEE', 'T-shirt blanc', 'piece', 12::numeric, 'cat-textile'),
    ('art-pel-mat', 'PEL-MAT', 'Film de pelliculage mat', 'rouleau', 1::numeric, 'cat-finition'),
    ('art-fin-carte', 'FIN-CARTE', 'Cartes de visite', 'piece', 100::numeric, 'cat-finis'),
    ('art-fin-flyer', 'FIN-FLYER', 'Flyers A5', 'piece', 200::numeric, 'cat-finis')
) as v(id, reference, name, unit, threshold, category_id)
where exists (select 1 from categories c where c.id = v.category_id)
  and not exists (
    select 1 from articles a where a.id = v.id or lower(a.reference) = lower(v.reference)
  );

insert into emplacements (id, entrepot_id, code, name, is_default, active)
select v.id, 'principal', v.code, v.name, false, true
from (
  values
    ('loc-papier', 'PAPIER', 'Papiers'),
    ('loc-encres', 'ENCRES', 'Encres'),
    ('loc-gdformat', 'GRAND-FORMAT', 'Grand format'),
    ('loc-textile', 'TEXTILE', 'Textile et DTF'),
    ('loc-finition', 'FINITION', 'Finition'),
    ('loc-finis', 'FINIS', 'Supports finis')
) as v(id, code, name)
where exists (select 1 from entrepot e where e.id = 'principal')
  and not exists (
    select 1 from emplacements x where x.id = v.id or lower(x.code) = lower(v.code)
  );

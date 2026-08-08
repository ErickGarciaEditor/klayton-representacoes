-- Pipeline de imagens dos catálogos: amplia o limite para os PDFs reais.
begin;

update storage.buckets
set file_size_limit = 104857600
where id = 'catalog-imports';

commit;

begin;

-- Hanya pengelola proyek dapat menetapkan administrator.
create function public.admin_aktif() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.administrator
    where id_pengguna = auth.uid() and aktif)
$$;
revoke all on function public.admin_aktif() from public, anon, authenticated;
grant execute on function public.admin_aktif() to authenticated;

do $$
declare nama text;
begin
  foreach nama in array array['pekerja','administrasi_pekerja','riwayat_kerja','kontak_darurat',
    'kompetensi_pekerja','penawaran_pekerja','kategori_keterampilan','keterampilan','keterampilan_pekerja']
  loop
    execute format('grant select on public.%I to authenticated', nama);
    execute format('create policy baca_admin on public.%I for select to authenticated
      using ((select public.admin_aktif()))', nama);
  end loop;
end;
$$;
grant select on public.status_administrasi, public.kesiapan_penawaran, public.kesiapan_pekerjaan
to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto-pekerja','foto-pekerja',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy foto_admin on storage.objects for all to authenticated
using (bucket_id = 'foto-pekerja' and (select public.admin_aktif()))
with check (bucket_id = 'foto-pekerja' and (select public.admin_aktif()));

-- Katalog: admin dapat mengubah nama dan kategori, dengan ID otomatis.
create function public.simpan_katalog(kategori text, nama text default null, kode text default null,
  kategori_lama text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare hasil text;
begin
  if not public.admin_aktif() then raise exception 'Akses ditolak.' using errcode = '42501'; end if;
  if kategori_lama is not null then
    update public.kategori_keterampilan set kategori_keterampilan = btrim(kategori)
    where kategori_keterampilan = kategori_lama;
    if not found then raise exception 'Kategori tidak ditemukan.'; end if;
  else
    insert into public.kategori_keterampilan values (btrim(kategori)) on conflict do nothing;
  end if;
  if nama is null then return btrim(kategori); end if;
  if kode is null then
    insert into public.keterampilan (nama_keterampilan, kategori_keterampilan)
    values (btrim(nama), btrim(kategori)) returning id_keterampilan into hasil;
  else
    update public.keterampilan set nama_keterampilan = btrim(nama), kategori_keterampilan = btrim(kategori)
    where id_keterampilan = kode returning id_keterampilan into hasil;
    if not found then raise exception 'Keterampilan tidak ditemukan.'; end if;
  end if;
  return hasil;
end;
$$;
revoke all on function public.simpan_katalog(text,text,text,text) from public, anon, authenticated;
grant execute on function public.simpan_katalog(text,text,text,text) to authenticated;
commit;

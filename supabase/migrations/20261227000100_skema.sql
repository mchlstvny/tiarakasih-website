begin;

create schema if not exists privat;
revoke all on schema privat from public, anon, authenticated;

create table public.administrator (
  id_pengguna uuid primary key references auth.users(id) on delete cascade,
  aktif boolean not null default false
);

create sequence privat.nomor_pekerja;
create sequence privat.nomor_penawaran;
create sequence privat.nomor_keterampilan;

-- Pertahankan lebar minimum ID tanpa memotong angka setelah P999 atau PN9999.
create function privat.buat_id(awalan text, nomor bigint, lebar integer)
returns text language sql immutable strict set search_path = '' as $$
  select awalan || lpad(nomor::text, greatest(lebar, length(nomor::text)), '0')
$$;

create table public.pekerja (
  id_pekerja text primary key default privat.buat_id('P', nextval('privat.nomor_pekerja'), 3),
  nama_pekerja text not null check (btrim(nama_pekerja) <> ''),
  tanggal_lahir date check (tanggal_lahir <= current_date),
  pendidikan_terakhir text,
  agama text,
  daerah_asal text,
  status_ketersediaan text check (status_ketersediaan in ('SIAP','PELATIHAN','BEKERJA','TIDAK_AKTIF')),
  keterampilan_dikonfirmasi boolean not null default false
);

create table public.administrasi_pekerja (
  id_pekerja text primary key references public.pekerja,
  foto_path text,
  nomor_telepon text check (btrim(nomor_telepon) <> ''),
  tempat_lahir text,
  alamat text,
  tanggal_bergabung date check (tanggal_bergabung <= current_date)
);

create table public.riwayat_kerja (
  id_riwayat uuid primary key default gen_random_uuid(),
  id_pekerja text not null references public.pekerja,
  jenis_pekerjaan text not null check (jenis_pekerjaan in ('NEWBORN','BAYI','BALITA','LANSIA','ART')),
  tanggal_mulai date,
  tanggal_selesai date,
  catatan text,
  check (tanggal_selesai >= tanggal_mulai)
);

create table public.kontak_darurat (
  id_kontak uuid primary key default gen_random_uuid(),
  id_pekerja text not null references public.pekerja,
  nama_kontak text not null check (btrim(nama_kontak) <> ''),
  nomor_telepon text not null check (btrim(nomor_telepon) <> ''),
  hubungan text
);

create table public.kompetensi_pekerja (
  id_pekerja text references public.pekerja,
  jenis_pekerjaan text check (jenis_pekerjaan in ('NEWBORN','BAYI','BALITA','LANSIA','ART')),
  pengalaman_bulan integer check (pengalaman_bulan >= 0),
  bersedia integer check (bersedia in (0,1)),
  primary key (id_pekerja, jenis_pekerjaan)
);

create table public.penawaran_pekerja (
  id_penawaran text primary key default privat.buat_id('PN', nextval('privat.nomor_penawaran'), 4),
  id_pekerja text not null,
  jenis_pekerjaan text not null,
  lokasi_penempatan text not null check (lokasi_penempatan in ('DALAM_MAKASSAR','LUAR_MAKASSAR')),
  bantu_pekerjaan_rumah integer not null check (bantu_pekerjaan_rumah in (0,1)),
  gaji_harapan bigint not null check (gaji_harapan > 0),
  gaji_minimum bigint not null check (gaji_minimum > 0 and gaji_minimum <= gaji_harapan),
  penawaran_aktif boolean not null default true,
  foreign key (id_pekerja, jenis_pekerjaan) references public.kompetensi_pekerja,
  unique (id_pekerja, jenis_pekerjaan, lokasi_penempatan, bantu_pekerjaan_rumah),
  check (jenis_pekerjaan <> 'ART' or bantu_pekerjaan_rumah = 0)
);

create table public.kategori_keterampilan (
  kategori_keterampilan text primary key check (btrim(kategori_keterampilan) <> '')
);
create unique index kategori_nama_unik on public.kategori_keterampilan (lower(btrim(kategori_keterampilan)));

create table public.keterampilan (
  id_keterampilan text primary key default privat.buat_id('K', nextval('privat.nomor_keterampilan'), 3),
  nama_keterampilan text not null check (btrim(nama_keterampilan) <> ''),
  kategori_keterampilan text not null references public.kategori_keterampilan on update cascade
);
create unique index keterampilan_nama_unik on public.keterampilan (lower(btrim(nama_keterampilan)));

create table public.keterampilan_pekerja (
  id_pekerja text references public.pekerja,
  id_keterampilan text references public.keterampilan,
  primary key (id_pekerja, id_keterampilan)
);

create index pekerja_nama on public.pekerja (lower(nama_pekerja));
create index pekerja_status on public.pekerja (status_ketersediaan);
create index kompetensi_jenis on public.kompetensi_pekerja (jenis_pekerjaan, pengalaman_bulan);
create index keterampilan_penugasan on public.keterampilan_pekerja (id_keterampilan);
create index riwayat_pekerja on public.riwayat_kerja (id_pekerja);
create index kontak_pekerja on public.kontak_darurat (id_pekerja);

create function privat.perbarui_waktu() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

-- Setiap tabel aplikasi memiliki RLS. Kebijakan baca ditambahkan di migrasi berikutnya.
do $$
declare nama text;
begin
  foreach nama in array array['administrator','pekerja','administrasi_pekerja','riwayat_kerja',
    'kontak_darurat','kompetensi_pekerja','penawaran_pekerja','kategori_keterampilan',
    'keterampilan','keterampilan_pekerja']
  loop
    execute format('alter table public.%I enable row level security', nama);
    execute format('revoke all on public.%I from public, anon, authenticated', nama);
    execute format('alter table public.%I add created_at timestamptz not null default now(),
      add updated_at timestamptz not null default now()', nama);
    execute format('create trigger perbarui_waktu before update on public.%I
      for each row execute function privat.perbarui_waktu()', nama);
  end loop;
end;
$$;

create function privat.periksa_penawaran() returns trigger language plpgsql set search_path = '' as $$
declare kesediaan integer;
begin
  if new.penawaran_aktif then
    select bersedia into kesediaan from public.kompetensi_pekerja
    where id_pekerja = new.id_pekerja and jenis_pekerjaan = new.jenis_pekerjaan
    for update;
    if kesediaan is distinct from 1 then
      raise exception 'Pekerja belum menyatakan bersedia untuk pekerjaan ini.';
    end if;
  end if;
  return new;
end;
$$;

create trigger periksa_penawaran before insert or update on public.penawaran_pekerja
for each row execute function privat.periksa_penawaran();

create function privat.nonaktifkan_penawaran() returns trigger language plpgsql set search_path = '' as $$
begin
  update public.penawaran_pekerja set penawaran_aktif = false
  where id_pekerja = new.id_pekerja and jenis_pekerjaan = new.jenis_pekerjaan and penawaran_aktif;
  return new;
end;
$$;

create trigger nonaktifkan_penawaran after update of bersedia on public.kompetensi_pekerja
for each row when (new.bersedia is distinct from 1)
execute function privat.nonaktifkan_penawaran();

create function privat.batalkan_konfirmasi() returns trigger language plpgsql set search_path = '' as $$
begin
  update public.pekerja set keterampilan_dikonfirmasi = false
  where id_pekerja = coalesce(new.id_pekerja, old.id_pekerja);
  return null;
end;
$$;

create trigger batalkan_konfirmasi after insert or delete on public.keterampilan_pekerja
for each row execute function privat.batalkan_konfirmasi();

create view public.status_administrasi with (security_invoker = true) as
select p.id_pekerja, p.status_ketersediaan,
  (p.tanggal_lahir is not null and a.nomor_telepon is not null and a.tanggal_bergabung is not null)
    as administrasi_lengkap,
  case
    when not p.keterampilan_dikonfirmasi then 'BELUM_DIKONFIRMASI'
    when exists (select 1 from public.keterampilan_pekerja k where k.id_pekerja = p.id_pekerja)
      then 'DAFTAR_DIKONFIRMASI'
    else 'TANPA_KETERAMPILAN_DIKONFIRMASI'
  end as status_keterampilan
from public.pekerja p left join public.administrasi_pekerja a using (id_pekerja);

create view public.kesiapan_penawaran with (security_invoker = true) as
select k.id_pekerja, k.jenis_pekerjaan, o.id_penawaran,
  coalesce(p.status_ketersediaan = 'SIAP' and k.bersedia = 1
    and k.pengalaman_bulan is not null and p.keterampilan_dikonfirmasi
    and o.penawaran_aktif, false) as siap_rekomendasi
from public.kompetensi_pekerja k
join public.pekerja p using (id_pekerja)
left join public.penawaran_pekerja o using (id_pekerja, jenis_pekerjaan);

create view public.kesiapan_pekerjaan with (security_invoker = true) as
select id_pekerja, jenis_pekerjaan, bool_or(siap_rekomendasi) as siap_rekomendasi
from public.kesiapan_penawaran group by id_pekerja, jenis_pekerjaan;

revoke all on public.status_administrasi, public.kesiapan_penawaran, public.kesiapan_pekerjaan
from public, anon, authenticated;
commit;

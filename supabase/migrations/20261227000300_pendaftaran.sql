begin;

-- Bagian yang tidak dikirim dipertahankan. Setiap baris yang dikirim adalah satu rekaman lengkap.
create function public.simpan_pekerja(data jsonb, kode text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  profil public.pekerja;
  admin public.administrasi_pekerja;
  item jsonb;
  tawaran public.penawaran_pekerja;
  daftar text[];
begin
  if not public.admin_aktif() then raise exception 'Akses ditolak.' using errcode = '42501'; end if;
  if jsonb_typeof(data) is distinct from 'object' then raise exception 'Data pekerja tidak valid.'; end if;
  if kode is null then
    insert into public.pekerja (nama_pekerja) values (btrim(data->>'nama_pekerja'))
    returning * into profil;
    kode := profil.id_pekerja;
  else
    select * into profil from public.pekerja where id_pekerja = kode for update;
    if not found then raise exception 'Pekerja tidak ditemukan.'; end if;
  end if;

  profil := jsonb_populate_record(profil, data);
  update public.pekerja set nama_pekerja = btrim(profil.nama_pekerja),
    tanggal_lahir = profil.tanggal_lahir, pendidikan_terakhir = profil.pendidikan_terakhir,
    agama = profil.agama, daerah_asal = profil.daerah_asal, status_ketersediaan = profil.status_ketersediaan
  where id_pekerja = kode;

  if data ? 'administrasi' then
    select * into admin from public.administrasi_pekerja where id_pekerja = kode;
    admin := jsonb_populate_record(admin, data->'administrasi');
    insert into public.administrasi_pekerja (id_pekerja, nomor_telepon, tempat_lahir, alamat, tanggal_bergabung, foto_path)
    values (kode, nullif(btrim(admin.nomor_telepon), ''), admin.tempat_lahir, admin.alamat,
      admin.tanggal_bergabung, admin.foto_path)
    on conflict (id_pekerja) do update set nomor_telepon = excluded.nomor_telepon,
      tempat_lahir = excluded.tempat_lahir, alamat = excluded.alamat,
      tanggal_bergabung = excluded.tanggal_bergabung, foto_path = excluded.foto_path;
  end if;

  if exists (
    select 1 from jsonb_array_elements(data->'kompetensi') as baris
    group by baris->>'jenis_pekerjaan' having count(*) > 1
  ) then raise exception 'Jenis pekerjaan berulang.'; end if;
  for item in select * from jsonb_array_elements(data->'kompetensi') loop
    insert into public.kompetensi_pekerja (id_pekerja, jenis_pekerjaan, pengalaman_bulan, bersedia)
    values (kode, item->>'jenis_pekerjaan', (item->>'pengalaman_bulan')::integer, (item->>'bersedia')::integer)
    on conflict (id_pekerja, jenis_pekerjaan) do update
      set pengalaman_bulan = excluded.pengalaman_bulan, bersedia = excluded.bersedia;
  end loop;

  for item in select * from jsonb_array_elements(data->'penawaran') loop
    tawaran := jsonb_populate_record(null::public.penawaran_pekerja, item);
    if tawaran.id_penawaran is null then
      if tawaran.penawaran_aktif is false then
        raise exception 'Penawaran baru harus aktif.';
      end if;
      insert into public.penawaran_pekerja (id_pekerja, jenis_pekerjaan, lokasi_penempatan,
        bantu_pekerjaan_rumah, gaji_harapan, gaji_minimum)
      values (kode, tawaran.jenis_pekerjaan, tawaran.lokasi_penempatan, tawaran.bantu_pekerjaan_rumah,
        tawaran.gaji_harapan, tawaran.gaji_minimum);
    elsif tawaran.penawaran_aktif is false then
      update public.penawaran_pekerja set penawaran_aktif = false
      where id_pekerja = kode and id_penawaran = tawaran.id_penawaran;
      if not found then raise exception 'Penawaran tidak ditemukan.'; end if;
    else
      if exists (select 1 from public.penawaran_pekerja
        where id_penawaran = tawaran.id_penawaran and id_pekerja = kode and (
          (item ? 'jenis_pekerjaan' and jenis_pekerjaan is distinct from tawaran.jenis_pekerjaan)
          or (item ? 'lokasi_penempatan' and lokasi_penempatan is distinct from tawaran.lokasi_penempatan)
          or (item ? 'bantu_pekerjaan_rumah' and bantu_pekerjaan_rumah is distinct from tawaran.bantu_pekerjaan_rumah)
        )) then raise exception 'Nonaktifkan penawaran lama dan pilih penawaran sesuai kondisi baru.'; end if;
      update public.penawaran_pekerja set gaji_harapan = tawaran.gaji_harapan,
        gaji_minimum = tawaran.gaji_minimum, penawaran_aktif = true
      where id_pekerja = kode and id_penawaran = tawaran.id_penawaran
        and (penawaran_aktif or (
          item->'konfirmasi_kesediaan' = 'true'::jsonb and item->'konfirmasi_gaji' = 'true'::jsonb
        ));
      if not found then raise exception 'Periksa penawaran dan konfirmasi kembali kesediaan serta gaji.'; end if;
    end if;
  end loop;

  if data ? 'keterampilan' then
    daftar := array(select jsonb_array_elements_text(data->'keterampilan'));
    if array_position(daftar, null) is not null or
      cardinality(daftar) <> (select count(distinct id) from unnest(daftar) id) then
      raise exception 'Daftar keterampilan tidak valid atau berulang.';
    end if;
    delete from public.keterampilan_pekerja where id_pekerja = kode and not (id_keterampilan = any(daftar));
    insert into public.keterampilan_pekerja (id_pekerja, id_keterampilan)
    select kode, id from unnest(daftar) id on conflict do nothing;
  end if;
  return kode;
end;
$$;

-- Konfirmasi terpisah memeriksa daftar yang benar-benar dilihat admin.
create function public.konfirmasi_keterampilan(kode text, daftar text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.admin_aktif() then raise exception 'Akses ditolak.' using errcode = '42501'; end if;
  perform 1 from public.pekerja where id_pekerja = kode for update;
  if not found then raise exception 'Pekerja tidak ditemukan.'; end if;
  if daftar is null or array(select id from unnest(daftar) id order by id) <>
    array(select id_keterampilan from public.keterampilan_pekerja where id_pekerja = kode order by id_keterampilan)
  then raise exception 'Daftar keterampilan berubah. Periksa kembali.'; end if;
  update public.pekerja set keterampilan_dikonfirmasi = true where id_pekerja = kode;
end;
$$;

revoke all on function public.simpan_pekerja(jsonb,text), public.konfirmasi_keterampilan(text,text[])
from public, anon, authenticated;
grant execute on function public.simpan_pekerja(jsonb,text), public.konfirmasi_keterampilan(text,text[])
to authenticated;
commit;

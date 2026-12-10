USE [LCWMikroMardin]
GO
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO

/*
  sp_TeraSatisAktar — Tera POS satışlarını Mikro v17'ye aktarır.

  Mikro v17 uyumluluk:
  - Sistem kolonları: MainProgramNo, VersionNo, MenuNo, MikroSpecial*, ExternalProgram*, Hash
  - CARI: cha_birimfiyat, cha_efatura_belge_tipi, vergi11-20, ilave_edilecek_kdv11-20,
          HareketGrupKodu*, ebelge/hub alanları
  - STOK: sth_birimfiyat, sth_eticaret_kanal_kodu, sth_bagli_ithalat_kodu, sth_tevkifat_sifirlandi_fl
  - special1-3 → nvarchar(127)
  - Hedef firma DB: MikroDesktop_FORUM (gerekirse değiştirin)
*/
ALTER PROC [dbo].[sp_TeraSatisAktar]
AS
BEGIN
	SET NOCOUNT ON;
	SET XACT_ABORT ON;

	DECLARE @errDescription varchar(max);

	DECLARE @InvoiceId int;
	DECLARE @InvoiceDate datetime;
	DECLARE @CurrentCode nvarchar(25);
	DECLARE @Store int;
	DECLARE @Currency nvarchar(25);
	DECLARE @CurrencyId int;
	DECLARE @WarehouseNo int;

	DECLARE @Barcode nvarchar(25);
	DECLARE @Price float;
	DECLARE @Quantity float;
	DECLARE @Vat int;
	DECLARE @Discount float;

	DECLARE @Seri nvarchar(25) = N'SFT';
	DECLARE @sth_evrakTip int = 4; -- Çıkış Faturası

	DECLARE @faturaGuid uniqueidentifier;
	DECLARE @TotalPrice float;
	DECLARE @TotalTax float;
	DECLARE @TotalDiscount float;
	DECLARE @satir int;

	DECLARE @VergiTutari float;
	DECLARE @tempPrice float;
	DECLARE @lineNet float;
	DECLARE @unitNet float;

	DECLARE CRS_Purchase CURSOR LOCAL FAST_FORWARD FOR
	SELECT
		h.[SNO] AS InvoiceID,
		CONVERT(date, [DT], 103) AS InvoiceDate,
		(CASE [STR]
			WHEN 1 THEN N'PRK.01'
			WHEN 2 THEN N'PRK.02'
			WHEN 3 THEN N'PRK.03'
			WHEN 4 THEN N'PRK.04'
			WHEN 5 THEN N'PRK.05'
			ELSE N'PRK.01'
		END) AS MikroCurrentCode,
		[STR] AS MikroStoreCode,
		N'TR' AS Currency,
		0 AS Kur_No,
		[STR] AS Depo
	FROM [Tera].[dbo].[TDT_HEADER] h
	WHERE [Type] = 2
	  AND [Status] = 0
	  AND EXISTS (
			SELECT 1
			FROM [Tera].dbo.TDT_DATA d
			WHERE d.[DATA] LIKE 'P%'
			  AND d.SNO = h.SNO
		);

	-- Detay cursor bir kez tanımlanır; OPEN sırasında @InvoiceId okunur (DYNAMIC)
	DECLARE CRS_Detail CURSOR LOCAL FAST_FORWARD FOR
	SELECT
		ISNULL((
			SELECT TOP 1 bar_stokkodu
			FROM MikroDesktop_FORUM..BARKOD_TANIMLARI
			WHERE bar_kodu = A.Barcode
		), N'01'),
		A.Price,
		A.Quantity,
		A.Vat,
		ISNULL(A.Discount, 0)
	FROM
	(
		SELECT S.Barcode, S.Flag, S.Vat, E.Price, E.Quantity, D.Discount
		FROM
		(
			SELECT
				[No],
				CONVERT(nvarchar(25), CONVERT(bigint, SUBSTRING(d.DATA, 2, 20))) AS Barcode,
				CONVERT(float, SUBSTRING(d.DATA, 40, 13)) / 100 AS TotalPrice,
				CONVERT(float, SUBSTRING(d.DATA, 22, 2)) AS Vat,
				CONVERT(int, SUBSTRING(d.DATA, 56, 8)) AS Flag
			FROM [Tera].dbo.TDT_DATA d
			WHERE d.[DATA] LIKE 'S%'
			  AND d.SNo = @InvoiceId
		) S
		LEFT JOIN
		(
			SELECT
				[No] - 1 AS [No],
				SUBSTRING(d.DATA, 50, 20) AS StokKodu,
				CONVERT(float, SUBSTRING(d.DATA, 2, 13)) / 100 AS Price,
				CONVERT(float, SUBSTRING(d.DATA, 16, 6)) AS Quantity
			FROM [Tera].dbo.TDT_DATA d
			WHERE d.[DATA] LIKE 'E%'
			  AND d.SNo = @InvoiceId
		) E ON S.[No] = E.[No]
		LEFT JOIN
		(
			SELECT
				[No] - 2 AS [No],
				CONVERT(float, SUBSTRING(d.DATA, 6, 13)) / 100 AS Discount
			FROM [Tera].dbo.TDT_DATA d
			WHERE d.[DATA] LIKE 'D%'
			  AND d.SNo = @InvoiceId
		) D ON S.[No] = D.[No]
	) A
	WHERE CONVERT(nvarchar(10), A.Flag) IN (N'0', N'10');

	BEGIN TRY
		BEGIN TRANSACTION;

		OPEN CRS_Purchase;
		FETCH NEXT FROM CRS_Purchase
			INTO @InvoiceId, @InvoiceDate, @CurrentCode, @Store, @Currency, @CurrencyId, @WarehouseNo;

		WHILE @@FETCH_STATUS = 0
		BEGIN
			SET @faturaGuid = NEWID();
			SET @TotalPrice = 0;
			SET @TotalTax = 0;
			SET @TotalDiscount = 0;
			SET @satir = 0;
			SET @Discount = 0;

			--------------------------------------------------------------------
			-- Fatura başlığı (Mikro v17 CARI_HESAP_HAREKETLERI)
			--------------------------------------------------------------------
			INSERT INTO [MikroDesktop_FORUM].[dbo].[CARI_HESAP_HAREKETLERI]
			(
				cha_Guid, cha_DBCno, cha_SpecRecNo, cha_iptal, cha_fileid,
				cha_hidden, cha_kilitli, cha_degisti, cha_CheckSum,
				cha_create_user, cha_create_date, cha_lastup_user, cha_lastup_date,
				cha_special1, cha_special2, cha_special3,
				cha_MainProgramNo, cha_VersionNo, cha_MenuNo,
				cha_MikroSpecial1, cha_MikroSpecial2, cha_MikroSpecial3,
				cha_ExternalProgramType, cha_ExternalProgramId, cha_Hash,
				cha_firmano, cha_subeno, cha_evrak_tip, cha_evrakno_seri, cha_evrakno_sira,
				cha_satir_no, cha_tarihi, cha_tip, cha_cinsi, cha_normal_Iade, cha_tpoz,
				cha_ticaret_turu, cha_belge_no, cha_belge_tarih, cha_aciklama,
				cha_satici_kodu, cha_EXIMkodu, cha_projekodu, cha_yat_tes_kodu,
				cha_cari_cins, cha_kod, cha_ciro_cari_kodu, cha_d_cins, cha_d_kur, cha_altd_kur,
				cha_grupno, cha_srmrkkodu, cha_kasa_hizmet, cha_kasa_hizkod,
				cha_karsidcinsi, cha_karsid_kur, cha_karsidgrupno, cha_karsisrmrkkodu,
				cha_miktari, cha_birimfiyat, cha_meblag, cha_aratoplam, cha_vade, cha_Vade_Farki_Yuz,
				cha_ft_iskonto1, cha_ft_iskonto2, cha_ft_iskonto3, cha_ft_iskonto4, cha_ft_iskonto5, cha_ft_iskonto6,
				cha_ft_masraf1, cha_ft_masraf2, cha_ft_masraf3, cha_ft_masraf4,
				cha_isk_mas1, cha_isk_mas2, cha_isk_mas3, cha_isk_mas4, cha_isk_mas5,
				cha_isk_mas6, cha_isk_mas7, cha_isk_mas8, cha_isk_mas9, cha_isk_mas10,
				cha_sat_iskmas1, cha_sat_iskmas2, cha_sat_iskmas3, cha_sat_iskmas4, cha_sat_iskmas5,
				cha_sat_iskmas6, cha_sat_iskmas7, cha_sat_iskmas8, cha_sat_iskmas9, cha_sat_iskmas10,
				cha_yuvarlama, cha_StFonPntr, cha_stopaj, cha_savsandesfonu, cha_avansmak_damgapul,
				cha_vergipntr, cha_vergisiz_fl, cha_otvtutari, cha_otvvergisiz_fl,
				cha_oiv_pntr, cha_oivtutari, cha_oiv_vergi, cha_oivergisiz_fl,
				cha_fis_tarih, cha_fis_sirano, cha_trefno, cha_sntck_poz, cha_reftarihi, cha_istisnakodu,
				cha_pos_hareketi,
				cha_meblag_ana_doviz_icin_gecersiz_fl, cha_meblag_alt_doviz_icin_gecersiz_fl, cha_meblag_orj_doviz_icin_gecersiz_fl,
				cha_sip_uid, cha_kirahar_uid, cha_vardiya_tarihi, cha_vardiya_no, cha_vardiya_evrak_ti,
				cha_ebelge_turu, cha_tevkifat_toplam, cha_e_islem_turu, cha_fatura_belge_turu, cha_diger_belge_adi,
				cha_uuid, cha_adres_no, cha_vergifon_toplam, cha_ilk_belge_tarihi, cha_ilk_belge_doviz_kuru,
				cha_HareketGrupKodu1, cha_HareketGrupKodu2, cha_HareketGrupKodu3,
				cha_ebelgeno_seri, cha_ebelgeno_sira, cha_hubid, cha_hubglbid, cha_bsba_e_belge_mi,
				cha_eticaret_kanal_kodu, cha_hizli_satis_kasa_no, cha_ebelge_Islemturu, cha_tevkifat_sifirlandi_fl,
				cha_vergi1, cha_vergi2, cha_vergi3, cha_vergi4, cha_vergi5,
				cha_vergi6, cha_vergi7, cha_vergi8, cha_vergi9, cha_vergi10,
				cha_vergi11, cha_vergi12, cha_vergi13, cha_vergi14, cha_vergi15,
				cha_vergi16, cha_vergi17, cha_vergi18, cha_vergi19, cha_vergi20,
				cha_ilave_edilecek_kdv1, cha_ilave_edilecek_kdv2, cha_ilave_edilecek_kdv3, cha_ilave_edilecek_kdv4, cha_ilave_edilecek_kdv5,
				cha_ilave_edilecek_kdv6, cha_ilave_edilecek_kdv7, cha_ilave_edilecek_kdv8, cha_ilave_edilecek_kdv9, cha_ilave_edilecek_kdv10,
				cha_ilave_edilecek_kdv11, cha_ilave_edilecek_kdv12, cha_ilave_edilecek_kdv13, cha_ilave_edilecek_kdv14, cha_ilave_edilecek_kdv15,
				cha_ilave_edilecek_kdv16, cha_ilave_edilecek_kdv17, cha_ilave_edilecek_kdv18, cha_ilave_edilecek_kdv19, cha_ilave_edilecek_kdv20,
				cha_efatura_belge_tipi
			)
			VALUES
			(
				@faturaGuid, 0, 0, 0, 51,
				0, 0, 0, 0,
				1, GETDATE(), 1, GETDATE(),
				N'', N'', N'',
				0, N'', N'',
				N'', N'', N'',
				0, N'TERA', 0,
				0, 0, 63, @Seri, @InvoiceId,
				0, CONVERT(date, @InvoiceDate, 103), 0, 6, 0, 0,
				0, N'', CONVERT(date, @InvoiceDate, 103), N'',
				N'', N'', N'', N'',
				0, @CurrentCode, @CurrentCode, @CurrencyId, 1, 1,
				0, N'', 0, N'',
				0, 1, 0, N'',
				0, 0, 0, 0, 0, 0,
				0, 0, 0, 0, 0, 0,
				0, 0, 0, 0,
				0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
				0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
				0, 0, 0, 0, 0,
				0, 0, 0, 0,
				0, 0, 0, 0,
				'1899-12-30', 0, N'', 0, '1899-12-30', 0,
				1, -- cha_pos_hareketi: Dış Kasadan Gelen
				0, 0, 0,
				'00000000-0000-0000-0000-000000000000',
				'00000000-0000-0000-0000-000000000000',
				'1899-12-30', 0, 0,
				0, 0, 0, 2, N'', -- belge_turu 2: Perakende Fiş
				CONVERT(nvarchar(40), NEWID()), 0, 0, '1899-12-30', 0,
				N'', N'', N'',
				N'', 0, N'', N'', 0,
				N'', 0, 0, 0,
				0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
				0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
				0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
				0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
				0
			);

			--------------------------------------------------------------------
			-- Fatura detayları (Mikro v17 STOK_HAREKETLERI)
			--------------------------------------------------------------------
			OPEN CRS_Detail;
			FETCH NEXT FROM CRS_Detail
				INTO @Barcode, @Price, @Quantity, @Vat, @Discount;

			WHILE @@FETCH_STATUS = 0
			BEGIN
				SET @VergiTutari = 0;
				SET @tempPrice = 0;
				SET @unitNet = @Price;
				SET @lineNet = 0;

				IF ISNULL(@Quantity, 0) = 0
					SET @Quantity = 1;

				IF @Vat = 2 -- %1
				BEGIN
					SET @tempPrice = (@Price - (@Discount / @Quantity)) / 1.01;
					SET @VergiTutari = @tempPrice * @Quantity * 0.01;
				END
				ELSE IF @Vat = 3 -- %8 (firma vergi tanımına göre güncelleyin)
				BEGIN
					SET @tempPrice = (@Price - (@Discount / @Quantity)) / 1.08;
					SET @VergiTutari = @tempPrice * @Quantity * 0.08;
				END
				ELSE IF @Vat = 4 -- %18
				BEGIN
					SET @tempPrice = (@Price - (@Discount / @Quantity)) / 1.18;
					SET @VergiTutari = @tempPrice * @Quantity * 0.18;
				END
				ELSE IF @Vat = 5 -- %20
				BEGIN
					SET @tempPrice = (@Price - (@Discount / @Quantity)) / 1.20;
					SET @VergiTutari = @tempPrice * @Quantity * 0.20;
				END
				ELSE
				BEGIN
					SET @tempPrice = @Price - (@Discount / @Quantity);
					SET @VergiTutari = 0;
				END;

				SET @lineNet = (@Price * @Quantity) - @VergiTutari;
				SET @unitNet = CASE WHEN @Quantity = 0 THEN 0 ELSE @lineNet / @Quantity END;

				SET @TotalPrice = @TotalPrice + @lineNet;
				SET @TotalTax = @TotalTax + ISNULL(@VergiTutari, 0);
				SET @TotalDiscount = @TotalDiscount + ISNULL(@Discount, 0);

				INSERT INTO [MikroDesktop_FORUM].[dbo].[STOK_HAREKETLERI]
				(
					sth_Guid, sth_DBCno, sth_SpecRECno, sth_iptal, sth_fileid,
					sth_hidden, sth_kilitli, sth_degisti, sth_checksum,
					sth_create_user, sth_create_date, sth_lastup_user, sth_lastup_date,
					sth_special1, sth_special2, sth_special3,
					sth_MainProgramNo, sth_VersionNo, sth_MenuNo,
					sth_MikroSpecial1, sth_MikroSpecial2, sth_MikroSpecial3,
					sth_ExternalProgramType, sth_ExternalProgramId, sth_Hash,
					sth_firmano, sth_subeno, sth_tarih, sth_tip, sth_cins, sth_normal_iade, sth_evraktip,
					sth_evrakno_seri, sth_evrakno_sira, sth_satirno, sth_belge_no, sth_belge_tarih, sth_stok_kod,
					sth_isk_mas1, sth_isk_mas2, sth_isk_mas3, sth_isk_mas4, sth_isk_mas5,
					sth_isk_mas6, sth_isk_mas7, sth_isk_mas8, sth_isk_mas9, sth_isk_mas10,
					sth_sat_iskmas1, sth_sat_iskmas2, sth_sat_iskmas3, sth_sat_iskmas4, sth_sat_iskmas5,
					sth_sat_iskmas6, sth_sat_iskmas7, sth_sat_iskmas8, sth_sat_iskmas9, sth_sat_iskmas10,
					sth_pos_satis, sth_promosyon_fl, sth_cari_cinsi, sth_cari_kodu, sth_cari_grup_no,
					sth_isemri_gider_kodu, sth_plasiyer_kodu,
					sth_har_doviz_cinsi, sth_har_doviz_kuru, sth_alt_doviz_kuru, sth_stok_doviz_cinsi, sth_stok_doviz_kuru,
					sth_miktar, sth_miktar2, sth_birim_pntr, sth_birimfiyat, sth_tutar,
					sth_iskonto1, sth_iskonto2, sth_iskonto3, sth_iskonto4, sth_iskonto5, sth_iskonto6,
					sth_masraf1, sth_masraf2, sth_masraf3, sth_masraf4,
					sth_vergi_pntr, sth_vergi, sth_masraf_vergi_pntr, sth_masraf_vergi,
					sth_netagirlik, sth_odeme_op, sth_aciklama, sth_sip_uid, sth_fat_uid,
					sth_giris_depo_no, sth_cikis_depo_no, sth_malkbl_sevk_tarihi,
					sth_cari_srm_merkezi, sth_stok_srm_merkezi, sth_fis_tarihi, sth_fis_sirano, sth_vergisiz_fl,
					sth_maliyet_ana, sth_maliyet_alternatif, sth_maliyet_orjinal, sth_adres_no,
					sth_parti_kodu, sth_lot_no, sth_kons_uid, sth_proje_kodu, sth_exim_kodu,
					sth_otv_pntr, sth_otv_vergi, sth_brutagirlik, sth_disticaret_turu, sth_otvtutari, sth_otvvergisiz_fl,
					sth_oiv_pntr, sth_oiv_vergi, sth_oivvergisiz_fl, sth_fiyat_liste_no, sth_oivtutari, sth_Tevkifat_turu,
					sth_nakliyedeposu, sth_nakliyedurumu, sth_yetkili_uid, sth_taxfree_fl, sth_ilave_edilecek_kdv,
					sth_ismerkezi_kodu, sth_HareketGrupKodu1, sth_HareketGrupKodu2, sth_HareketGrupKodu3,
					sth_Olcu1, sth_Olcu2, sth_Olcu3, sth_Olcu4, sth_Olcu5, sth_FormulMiktarNo, sth_FormulMiktar,
					sth_eirs_senaryo, sth_eirs_tipi, sth_teslim_tarihi, sth_matbu_fl,
					sth_satis_fiyat_doviz_cinsi, sth_satis_fiyat_doviz_kuru,
					sth_eticaret_kanal_kodu, sth_bagli_ithalat_kodu, sth_tevkifat_sifirlandi_fl
				)
				VALUES
				(
					NEWID(), 0, 0, 0, 16,
					0, 0, 0, 0,
					1, GETDATE(), 1, GETDATE(),
					N'', N'', N'',
					0, N'', N'',
					N'', N'', N'',
					0, N'TERA', 0,
					0, 0, CONVERT(date, @InvoiceDate, 103), 1, 0, 0, @sth_evrakTip,
					@Seri, @InvoiceId, @satir, CONVERT(nvarchar(25), @InvoiceId), CONVERT(date, @InvoiceDate, 103), @Barcode,
					0, 1, 1, 1, 1, 1, 1, 1, 1, 1,
					0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
					1, 0, 0, @CurrentCode, 0,
					N'', N'',
					@CurrencyId, 1, 1, 0, 1,
					@Quantity, @Quantity, 1, @unitNet, @lineNet,
					@Discount, 0, 0, 0, 0, 0,
					0, 0, 0, 0,
					@Vat, @VergiTutari, 0, 0,
					0, 0, N'',
					'00000000-0000-0000-0000-000000000000',
					@faturaGuid,
					@Store, @Store, @InvoiceDate,
					N'', N'', '1899-12-30', 0, 0,
					0, 0, 0, 0,
					N'', 0, '00000000-0000-0000-0000-000000000000', N'', N'',
					0, 0, 0, 0, 0, 0,
					0, 0, 0, 0, 0, 0,
					0, 0, '00000000-0000-0000-0000-000000000000', 0, 0,
					N'', N'', N'', N'',
					0, 0, 0, 0, 0, 0, 0,
					0, 0, '1899-12-30', 0,
					0, 0,
					N'', N'', 0
				);

				SET @satir = @satir + 1;

				FETCH NEXT FROM CRS_Detail
					INTO @Barcode, @Price, @Quantity, @Vat, @Discount;
			END;

			CLOSE CRS_Detail;

			UPDATE [Tera].[dbo].[TDT_HEADER]
			SET [Status] = 1
			WHERE Sno = @InvoiceId;

			UPDATE [MikroDesktop_FORUM].[dbo].[CARI_HESAP_HAREKETLERI]
			SET
				cha_meblag = ISNULL(@TotalPrice, 0) + ISNULL(@TotalTax, 0) - ISNULL(@TotalDiscount, 0),
				cha_aratoplam = ISNULL(@TotalPrice, 0),
				cha_vergi3 = ISNULL(@TotalTax, 0),
				cha_ft_iskonto1 = ISNULL(@TotalDiscount, 0),
				cha_birimfiyat = 0,
				cha_lastup_date = GETDATE()
			WHERE cha_Guid = @faturaGuid;

			FETCH NEXT FROM CRS_Purchase
				INTO @InvoiceId, @InvoiceDate, @CurrentCode, @Store, @Currency, @CurrencyId, @WarehouseNo;
		END;

		CLOSE CRS_Purchase;
		COMMIT TRANSACTION;
	END TRY
	BEGIN CATCH
		SET @errDescription = CONVERT(varchar(500), ERROR_MESSAGE());

		IF CURSOR_STATUS('local', 'CRS_Detail') >= 0
			CLOSE CRS_Detail;

		IF CURSOR_STATUS('local', 'CRS_Purchase') >= 0
			CLOSE CRS_Purchase;

		IF @@TRANCOUNT > 0
			ROLLBACK TRANSACTION;

		RAISERROR (@errDescription, 12, 1);
		RETURN;
	END CATCH;

	DEALLOCATE CRS_Detail;
	DEALLOCATE CRS_Purchase;

	SET NOCOUNT OFF;
END
GO

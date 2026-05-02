/*
  MOCK catalog for delivery-create UI tests (ClientID = 3 by default).

  A) [MOCK] שירותים — ללא כפתור מלאי  → WorkGroups.ItemBox = 0 + WorkGroupsInvoice
  B) [MOCK] צמיגים — כפתור ממלאי      → WorkGroups.ItemBox = 1 + Menufacturers + TsmigimPriceList
  C) לקוח + רכב MOCK → FindCustList / FindCustFromCar (Customers + Cars)

  Change @ClientID to match your logged-in Users.ClientID.
  Uses GroupId 9101 / 9102 to avoid clashing with older [TEST] rows (9001/9002).
*/

SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @ClientID INT = 3;
DECLARE @GInvoice INT = 9101;
DECLARE @GTires INT = 9102;
DECLARE @MockCustomerID INT;
DECLARE @MockInternalID INT = 1000;
DECLARE @MfrId INT;
DECLARE @LineId INT;

BEGIN TRY
    BEGIN TRAN;

    /* --- לקוח MOCK (חיפוש לפי שם: %דמו% או %MOCK%) --- */
    IF NOT EXISTS (
        SELECT 1
        FROM [CentralDB].[dbo].[Customers]
        WHERE [ClientID] = @ClientID
          AND [Name] LIKE N'%[[]MOCK] לקוח דמו לתעודה%'
    )
    BEGIN
        INSERT INTO [CentralDB].[dbo].[Customers] (
            [ClientID],
            [InternalID],
            [Name],
            [NotActive],
            [CarNum],
            [ShipmentAllinOne],
            [ContactPerson],
            [Phone1],
            [CellPhone]
        )
        VALUES (
            @ClientID,
            @MockInternalID,
            N'[MOCK] לקוח דמו לתעודה',
            0,
            N'MOCK-77-777',
            0,
            N'[MOCK] איש קשר',
            N'050-0000001',
            N'050-0000001'
        );
        SET @MockCustomerID = CAST(SCOPE_IDENTITY() AS INT);
    END
    ELSE
        SELECT TOP (1)
            @MockCustomerID = [CustomerID],
            @MockInternalID = ISNULL([InternalID], 1000)
        FROM [CentralDB].[dbo].[Customers]
        WHERE [ClientID] = @ClientID
          AND [Name] LIKE N'%[[]MOCK] לקוח דמו לתעודה%'
        ORDER BY [CustomerID];

    /* --- רכב MOCK (חיפוש לפי מספר רכב: MOCK-77-777) --- */
    IF @MockCustomerID IS NOT NULL
       AND NOT EXISTS (
            SELECT 1
            FROM [CentralDB].[dbo].[Cars]
            WHERE [ClientID] = @ClientID
              AND [CarNum] = N'MOCK-77-777'
        )
        INSERT INTO [CentralDB].[dbo].[Cars] (
            [ClientID],
            [CustomerID],
            [InternalID],
            [CarNum],
            [TypeOfCar],
            [CustomerName],
            [BodyNum],
            [Pnimi]
        )
        VALUES (
            @ClientID,
            @MockCustomerID,
            @MockInternalID,
            N'MOCK-77-777',
            N'[MOCK] רכב פרטי',
            N'[MOCK] לקוח דמו לתעודה',
            N'',
            N''
        );

    IF NOT EXISTS (
        SELECT 1 FROM [CentralDB].[dbo].[WorkGroups]
        WHERE [ClientID] = @ClientID AND [GroupId] = @GInvoice
    )
        INSERT INTO [CentralDB].[dbo].[WorkGroups] (
            [ClientID], [GroupId], [Description], [ItemBox], [Block], [BPrecent], [BMoney], [SortOrder]
        )
        VALUES (
            @ClientID,
            @GInvoice,
            N'[MOCK] שירותים — ללא כפתור מלאי',
            0,
            0,
            0,
            0,
            1
        );

    IF NOT EXISTS (
        SELECT 1 FROM [CentralDB].[dbo].[WorkGroups]
        WHERE [ClientID] = @ClientID AND [GroupId] = @GTires
    )
        INSERT INTO [CentralDB].[dbo].[WorkGroups] (
            [ClientID], [GroupId], [Description], [ItemBox], [Block], [BPrecent], [BMoney], [SortOrder]
        )
        VALUES (
            @ClientID,
            @GTires,
            N'[MOCK] צמיגים — כפתור ממלאי',
            1,
            0,
            0,
            0,
            2
        );

    IF NOT EXISTS (
        SELECT 1
        FROM [CentralDB].[dbo].[WorkGroupsInvoice]
        WHERE [ClientID] = @ClientID AND [GroupId] = @GInvoice AND [Description] LIKE N'%[MOCK] שורת שירות א%'
    )
        INSERT INTO [CentralDB].[dbo].[WorkGroupsInvoice] (
            [ClientID], [GroupId], [Description], [ItemBox], [Block], [BPrecent], [BMoney], [SortOrder]
        )
        VALUES
            (@ClientID, @GInvoice, N'[MOCK] שורת שירות א׳ — יישור ואיזון', 0, 0, 0, 0, 1),
            (@ClientID, @GInvoice, N'[MOCK] שורת שירות ב׳ — בדיקת לחץ', 0, 0, 0, 0, 2);

    DECLARE @MfrId INT;
    IF NOT EXISTS (
        SELECT 1
        FROM [CentralDB].[dbo].[Menufacturers]
        WHERE [ClientID] = @ClientID AND [MenufacturerName] = N'MOCK-TIRE-MFR'
    )
    BEGIN
        SET @MfrId = (
            SELECT ISNULL(MAX([MenufacturerID]), 0) + 1
            FROM [CentralDB].[dbo].[Menufacturers]
            WHERE [ClientID] = @ClientID
        );
        INSERT INTO [CentralDB].[dbo].[Menufacturers] (
            [ClientID], [MenufacturerID], [MenufacturerName], [DiscountType], [Discount], [Active]
        )
        VALUES (@ClientID, @MfrId, N'MOCK-TIRE-MFR', 0, 0, 1);
    END
    ELSE
        SELECT TOP (1) @MfrId = [MenufacturerID]
        FROM [CentralDB].[dbo].[Menufacturers]
        WHERE [ClientID] = @ClientID AND [MenufacturerName] = N'MOCK-TIRE-MFR'
        ORDER BY [MenufacturerID];

    IF NOT EXISTS (
        SELECT 1
        FROM [CentralDB].[dbo].[TsmigimPriceList]
        WHERE [ClientID] = @ClientID
          AND [MenufacturerName] = N'MOCK-TIRE-MFR'
          AND [Wide] = 205
          AND [Hatach] = 55
          AND [Hight] = 16
    )
    BEGIN
        DECLARE @LineId INT = (
            SELECT ISNULL(MAX([LineID]), 0) + 1
            FROM [CentralDB].[dbo].[TsmigimPriceList]
            WHERE [ClientID] = @ClientID
        );
        INSERT INTO [CentralDB].[dbo].[TsmigimPriceList] (
            [ClientID],
            [MenufacturerID],
            [MenufacturerName],
            [MenufacturerDegem],
            [Update],
            [Description],
            [Price],
            [Wide],
            [Hatach],
            [Hight],
            [Degem],
            [Size],
            [LineID],
            [OurID],
            [WearHouseID],
            [BuyPrice],
            [QuntInML],
            [MinML],
            [MaxDef],
            [DOTW],
            [DOTY]
        )
        VALUES (
            @ClientID,
            @MfrId,
            N'MOCK-TIRE-MFR',
            N'',
            GETDATE(),
            N'[MOCK] צמיג 205/55R16 — Summer',
            449.9,
            205,
            55,
            16,
            N'MOCK-DEG-5516',
            N'205/55R16',
            @LineId,
            910001,
            1,
            310,
            12,
            0,
            0,
            0,
            0
        );
    END

    COMMIT TRAN;
    PRINT N'Done. Invoice category GroupId=' + CAST(@GInvoice AS NVARCHAR(20)) + N', Tires GroupId=' + CAST(@GTires AS NVARCHAR(20));
    PRINT N'Modal search: manufacturer MOCK-TIRE-MFR, 205 / 55 / 16';
    PRINT N'Customer MOCK: search name contains "דמו" or "MOCK". Car plate: MOCK-77-777';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRAN;
    THROW;
END CATCH;

/*
  אם INSERT ל-Customers נכשל (עמודות NOT NULL חסרות), הרץ ב-SSMS:
  EXEC sp_help N'CentralDB.dbo.Customers';
  והוסף עמודות/ערכי ברירת מחדל בהתאם.
  אם CustomerID אינו IDENTITY, החלף את הבלוק לעיל ב-INSERT שכולל CustomerID = (MAX+1).
*/

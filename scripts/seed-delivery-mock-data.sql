/*
  Mock data for testing delivery-note create flow (FindCustList, FindCustFromCar,
  FindCategories, FindItemList, FindMenufacturers, FindTsmigimList).

  HOW TO USE
  1. In SSMS: connect to the same server/database your app uses (tables live in CentralDB per your procs).
  2. Set @ClientID to the same integer as localStorage "clientId" after login (Users.ClientID).
  3. Run the whole script once.

  If INSERT fails: open table Designer or sp_help on the table and add/remove columns
  (your schema may differ slightly from this template).

  NOTE: If GroupId / MenufacturerID / LineID are IDENTITY columns, either enable
  IDENTITY_INSERT for those inserts or remove explicit keys and use SCOPE_IDENTITY()
  to wire dependent rows (adjust script accordingly).

  TESTING IN THE APP
  - Search customer by name: contains "בדיקה" or "MOCK"
  - Search by car number: 999-99-999
  - Tire line: category "[MOCK] צמיגים (מלאי)", manufacturer "MOCK-MFR", sizes 205 / 55 / 16
*/

SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @ClientID INT = 1; /* <<< change to your ClientID */

BEGIN TRY    BEGIN TRAN;

    /* --- Customers: adjust column list if your table has different NOT NULL rules --- */
    DECLARE @CustomerID INT;
    DECLARE @InternalID INT = 0;

    IF NOT EXISTS (
        SELECT 1
        FROM [CentralDB].[dbo].[Customers]
        WHERE [ClientID] = @ClientID
          AND [Name] LIKE N'%[MOCK] לקוח בדיקה%'
    )
    BEGIN
        INSERT INTO [CentralDB].[dbo].[Customers] (
            [ClientID],
            [Name],
            [NotActive],
            [CarNum],
            [Phone1],
            [CellPhone],
            [ContactPerson],
            [Comments]
        )
        VALUES (
            @ClientID,
            N'[MOCK] לקוח בדיקה פנצריה',
            0,
            N'999-99-999',
            N'050-0000000',
            N'050-0000000',
            N'איש קשר בדיקה',
            N'רשומת בדיקה — אפשר למחוק'
        );

        SET @CustomerID = CAST(SCOPE_IDENTITY() AS INT);
    END
    ELSE
        SELECT TOP (1) @CustomerID = [CustomerID]
        FROM [CentralDB].[dbo].[Customers]
        WHERE [ClientID] = @ClientID
          AND [Name] LIKE N'%[MOCK] לקוח בדיקה%'
        ORDER BY [CustomerID];

    IF @CustomerID IS NULL
        THROW 50001, N'Failed to resolve @CustomerID for mock customer.', 1;

    /* Try to read InternalID from customer row if column exists */
    SELECT @InternalID = ISNULL([InternalID], 0)
    FROM [CentralDB].[dbo].[Customers]
    WHERE [ClientID] = @ClientID
      AND [CustomerID] = @CustomerID;

    /* --- Cars (FindCustFromCar) --- */
    IF NOT EXISTS (
        SELECT 1
        FROM [CentralDB].[dbo].[Cars]
        WHERE [ClientID] = @ClientID
          AND [CarNum] = N'999-99-999'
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
            @CustomerID,
            @InternalID,
            N'999-99-999',
            N'רכב בדיקה',
            N'[MOCK] לקוח בדיקה פנצריה',
            N'',
            N''
        );

    /* --- Work groups: one normal + one ItemBox (tires / stock in UI) --- */
    DECLARE @GroupService INT;
    DECLARE @GroupTire INT;

    IF NOT EXISTS (
        SELECT 1
        FROM [CentralDB].[dbo].[WorkGroups]
        WHERE [ClientID] = @ClientID
          AND [Description] = N'[MOCK] שירותים'
    )
    BEGIN
        SET @GroupService = (
            SELECT ISNULL(MAX([GroupId]), 0) + 1
            FROM [CentralDB].[dbo].[WorkGroups]
            WHERE [ClientID] = @ClientID
        );
        INSERT INTO [CentralDB].[dbo].[WorkGroups] (
            [ClientID],
            [GroupId],
            [Description],
            [ItemBox],
            [Block],
            [BPrecent],
            [BMoney],
            [SortOrder]
        )
        VALUES (
            @ClientID,
            @GroupService,
            N'[MOCK] שירותים',
            0,
            0,
            0,
            0,
            1
        );
    END
    ELSE
        SELECT TOP (1) @GroupService = [GroupId]
        FROM [CentralDB].[dbo].[WorkGroups]
        WHERE [ClientID] = @ClientID
          AND [Description] = N'[MOCK] שירותים'
        ORDER BY [GroupId];

    IF NOT EXISTS (
        SELECT 1
        FROM [CentralDB].[dbo].[WorkGroups]
        WHERE [ClientID] = @ClientID
          AND [Description] = N'[MOCK] צמיגים'
    )
    BEGIN
        SET @GroupTire = (
            SELECT ISNULL(MAX([GroupId]), 0) + 1
            FROM [CentralDB].[dbo].[WorkGroups]
            WHERE [ClientID] = @ClientID
        );
        INSERT INTO [CentralDB].[dbo].[WorkGroups] (
            [ClientID],
            [GroupId],
            [Description],
            [ItemBox],
            [Block],
            [BPrecent],
            [BMoney],
            [SortOrder]
        )
        VALUES (
            @ClientID,
            @GroupTire,
            N'[MOCK] צמיגים',
            1,
            0,
            0,
            0,
            2
        );
    END
    ELSE
        SELECT TOP (1) @GroupTire = [GroupId]
        FROM [CentralDB].[dbo].[WorkGroups]
        WHERE [ClientID] = @ClientID
          AND [Description] = N'[MOCK] צמיגים'
        ORDER BY [GroupId];

    /* --- Invoice lines for service group only --- */
    IF NOT EXISTS (
        SELECT 1
        FROM [CentralDB].[dbo].[WorkGroupsInvoice]
        WHERE [ClientID] = @ClientID
          AND [GroupId] = @GroupService
    )
        INSERT INTO [CentralDB].[dbo].[WorkGroupsInvoice] (
            [ClientID],
            [GroupId],
            [Description],
            [SortOrder]
        )
        VALUES
            (@ClientID, @GroupService, N'[MOCK] כיוון ואיזון', 1),
            (@ClientID, @GroupService, N'[MOCK] בדיקת לחץ אוויר', 2);

    /* --- Manufacturer + price row (FindMenufacturers / FindTsmigimList) --- */
    DECLARE @MfrId INT;
    IF NOT EXISTS (
        SELECT 1
        FROM [CentralDB].[dbo].[Menufacturers]
        WHERE [ClientID] = @ClientID
          AND [MenufacturerName] = N'MOCK-MFR'
    )
    BEGIN
        SET @MfrId = (
            SELECT ISNULL(MAX([MenufacturerID]), 0) + 1
            FROM [CentralDB].[dbo].[Menufacturers]
            WHERE [ClientID] = @ClientID
        );
        INSERT INTO [CentralDB].[dbo].[Menufacturers] (
            [ClientID],
            [MenufacturerID],
            [MenufacturerName],
            [DiscountType],
            [Discount],
            [Active]
        )
        VALUES (@ClientID, @MfrId, N'MOCK-MFR', 0, 0, 1);
    END
    ELSE
        SELECT TOP (1) @MfrId = [MenufacturerID]
        FROM [CentralDB].[dbo].[Menufacturers]
        WHERE [ClientID] = @ClientID
          AND [MenufacturerName] = N'MOCK-MFR'
        ORDER BY [MenufacturerID];

    DECLARE @LineID INT = (
        SELECT ISNULL(MAX([LineID]), 0) + 1
        FROM [CentralDB].[dbo].[TsmigimPriceList]
        WHERE [ClientID] = @ClientID
    );

    IF NOT EXISTS (
        SELECT 1
        FROM [CentralDB].[dbo].[TsmigimPriceList]
        WHERE [ClientID] = @ClientID
          AND [MenufacturerName] = N'MOCK-MFR'
          AND [Wide] = 205
          AND [Hatach] = 55
          AND [Hight] = 16
    )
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
            N'MOCK-MFR',
            N'',
            GETDATE(),
            N'[MOCK] צמיג 205/55R16',
            450.00,
            205,
            55,
            16,
            N'MOCK-DEGEM',
            N'205/55R16',
            @LineID,
            10001,
            1,
            300.00,
            4,
            0,
            0,
            0,
            0
        );

    COMMIT TRAN;
    PRINT N'Mock seed completed for ClientID = ' + CAST(@ClientID AS NVARCHAR(20));
    PRINT N'Customer search: name contains בדיקה or MOCK';
    PRINT N'Car search: 999-99-999';
    PRINT N'Tire search: manufacturer MOCK-MFR,205 / 55 / 16';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRAN;
    DECLARE @Err NVARCHAR(4000) = ERROR_MESSAGE();
    PRINT N'Seed failed: ' + @Err;
    THROW;
END CATCH;

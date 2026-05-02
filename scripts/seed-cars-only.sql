/*
  Insert mock rows into [CentralDB].[dbo].[Cars] only.

  Source clients: [ClientsList] — same ClientIDs as in your environment (2–6).

  Each car is tied to the first [Customers] row for that ClientID (ORDER BY CustomerID).
  If a client has no customers yet, no car is inserted for that client — run the
  diagnostic query at the bottom to see which clients need Customers first.

  Car numbers for FindCustFromCar tests (exact match):
    ClientID 2 → 88-888-02
    ClientID 3 → 88-888-03
    …
    ClientID 6 → 88-888-06

  Re-run safe: skips when (ClientID, CarNum) already exists.
*/

SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRAN;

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
    SELECT
        cl.[ClientID],
        cust.[CustomerID],
        ISNULL(cust.[InternalID], 0),
        N'88-888-' + RIGHT(N'0' + CAST(cl.[ClientID] AS NVARCHAR(10)), 2),
        N'רכב בדיקה — ' + cl.[ClientName],
        ISNULL(NULLIF(LTRIM(RTRIM(cust.[Name])), N''), cl.[ClientName]),
        N'',
        N''
    FROM [CentralDB].[dbo].[ClientsList] AS cl
    INNER JOIN (
        SELECT
            c.[ClientID],
            c.[CustomerID],
            c.[InternalID],
            c.[Name],
            ROW_NUMBER() OVER (PARTITION BY c.[ClientID] ORDER BY c.[CustomerID]) AS rn
        FROM [CentralDB].[dbo].[Customers] AS c
    ) AS cust
        ON cust.[ClientID] = cl.[ClientID]
       AND cust.rn = 1
    WHERE cl.[ClientID] IN (2, 3, 4, 5, 6)
      AND NOT EXISTS (
            SELECT 1
            FROM [CentralDB].[dbo].[Cars] AS car
            WHERE car.[ClientID] = cl.[ClientID]
              AND car.[CarNum] = N'88-888-' + RIGHT(N'0' + CAST(cl.[ClientID] AS NVARCHAR(10)), 2)
        );

    DECLARE @Inserted INT = @@ROWCOUNT;

    COMMIT TRAN;

    PRINT N'Cars inserted: ' + CAST(@Inserted AS NVARCHAR(20));
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRAN;
    THROW;
END CATCH;

/* Clients from ClientsList with no Customers — add a customer before a car can be created */
SELECT
    cl.[ClientID],
    cl.[ClientName],
    N'אין רשומה ב-Customers — הוסף לקוח לפני רכב' AS [Note]
FROM [CentralDB].[dbo].[ClientsList] AS cl
WHERE cl.[ClientID] IN (2, 3, 4, 5, 6)
  AND NOT EXISTS (
        SELECT 1
        FROM [CentralDB].[dbo].[Customers] AS c
        WHERE c.[ClientID] = cl.[ClientID]
    );

/* Expected demo plates per client */
SELECT v.[ClientID], v.[ExpectedCarNum]
FROM (VALUES
    (2, N'88-888-02'),
    (3, N'88-888-03'),
    (4, N'88-888-04'),
    (5, N'88-888-05'),
    (6, N'88-888-06')
) AS v([ClientID], [ExpectedCarNum])
ORDER BY v.[ClientID];

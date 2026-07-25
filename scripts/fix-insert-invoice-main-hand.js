const fs = require('fs');
const path = require('path');
const sql = require('mssql');

const envPath = path.join(__dirname, '..', '.env');
for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m || line.trim().startsWith('#')) continue;
    let v = m[2].trim();
    if (
        (v.startsWith('"') && v.endsWith('"')) ||
        (v.startsWith("'") && v.endsWith("'"))
    ) {
        v = v.slice(1, -1);
    }
    if (process.env[m[1]] == null) process.env[m[1]] = v;
}

const alterSql = `
ALTER PROCEDURE [dbo].[InsertInvoiceMainHand] 
			@ClientID int
           ,@Date nvarchar(10) 
           ,@Time nvarchar(10)
           ,@CustomerID int
           ,@CostomerName nvarchar(50)
           ,@CarNum nvarchar(50)
           ,@Kil nvarchar(20)
           ,@TypeOfCar nvarchar(40)
           ,@Comments nvarchar(255)
           ,@WorkerID smallint
           ,@WorkerName nvarchar(25)
           ,@NumPayCredit nvarchar(50)
           ,@PhoneN nvarchar(50)
           ,@ConfirmationNumber nvarchar(50)
           ,@ConfirmationNumber9 nvarchar(50)
           ,@DepID int

AS 
	SET NOCOUNT ON 
	SET XACT_ABORT ON  
	
	BEGIN TRAN

INSERT INTO [dbo].[InvoiceMainHand]
           ([ClientID]
		   ,[InvoiceID]
           ,[Time]
           ,[Date]
           ,[CustomerID]
           ,[CostomerName]
           ,[CarNum]
           ,[Kil]
           ,[TypeOfCar]
           ,[Comments]
           ,[WorkerID]
           ,[WorkerName]
           ,[NumPayCredit]
           ,[Invoiced]
           ,[InvoicedDate]
           ,[KupaTrans]
           ,[KupaTransDate]
           ,[YomanTrans]
           ,[YomanTransDate]
           ,[PhoneN]
		   ,[ConfirmationNumber]
		   ,[ConfirmationNumber9]
           ,[DepID])
     VALUES
           (@ClientID
		   ,(SELECT ISNULL(MAX([InvoiceID]), 0) + 1 FROM [CentralDB].[dbo].[InvoiceMainHand] WHERE [ClientID]=@ClientID) 
           ,@Time 
           ,@Date
           ,@CustomerID 
           ,@CostomerName 
           ,@CarNum 
           ,@Kil 
           ,@TypeOfCar 
           ,@Comments 
           ,@WorkerID 
           ,@WorkerName 
           ,@NumPayCredit 
           ,0 
           ,'2000-01-01' 
           ,0 
           ,'2000-01-01' 
           ,0 
           ,'2000-01-01' 
           ,@PhoneN 
           ,@ConfirmationNumber 
           ,@ConfirmationNumber9 
		   ,@DepID)

SELECT ISNULL(MAX([InvoiceID]), 0) as InvID FROM [CentralDB].[dbo].[InvoiceMainHand] where [ClientID]=@ClientID

COMMIT
`;

(async () => {
    const pool = await sql.connect({
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        server: process.env.DB_SERVER,
        port: Number(process.env.DB_PORT || 1433),
        database: process.env.DB_NAME,
        options: { encrypt: false, trustServerCertificate: true },
    });

    await pool.request().batch(alterSql);

    const def = await pool.request().query(`
        SELECT OBJECT_DEFINITION(OBJECT_ID('dbo.InsertInvoiceMainHand')) AS def
    `);
    const text = def.recordset[0]?.def || '';
    const ok = /ISNULL\s*\(\s*MAX\s*\(\s*\[InvoiceID\]\s*\)\s*,\s*0\s*\)\s*\+\s*1/i.test(text);
    console.log(ok ? 'OK: InsertInvoiceMainHand now uses ISNULL(MAX(InvoiceID),0)+1' : 'FAIL: ISNULL not found');
    await pool.close();
    if (!ok) process.exit(1);
})().catch((e) => {
    console.error(e);
    process.exit(1);
});

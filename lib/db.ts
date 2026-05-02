import sql from 'mssql';

export const dbConfig: sql.config = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER!,
    port: Number(process.env.DB_PORT ?? 1433),
    database: process.env.DB_NAME, // וודא שב-.env זה DB_NAME או שנה ל-DB_DATABASE
    options: {
        encrypt: false, // שינוי ל-false כפי שמופיע בדוגמה שעובדת לך
        trustServerCertificate: true
    },
};

export async function executeQuery(procedureName: string, params: any[] = []) {
    try {
        const pool = await sql.connect(dbConfig);
        const request = pool.request();
        params.forEach(param => {
            request.input(param.name, param.type, param.value);
        });
        const result = await request.execute(procedureName);
        return result;
    } catch (err: any) {
        console.error("SQL Error:", err.message);
        throw err;
    }
}

/** שאילתת טקסט חופשית (למשל MAX(ShipmentID)) — עם פרמטרים מנויים בלבד */
export async function executeSql(
    sqlText: string,
    params: { name: string; type: sql.ISqlType; value: unknown }[],
) {
    const pool = await sql.connect(dbConfig);
    const request = pool.request();
    params.forEach((p) => request.input(p.name, p.type, p.value));
    return request.query(sqlText);
}
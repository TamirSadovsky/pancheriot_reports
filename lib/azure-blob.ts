import {
    BlobSASPermissions,
    BlobServiceClient,
    generateBlobSASQueryParameters,
    StorageSharedKeyCredential,
} from '@azure/storage-blob';

const CONTAINER_NAME = 'invoices';

function getCredentials() {
    const accountName = process.env.AZURE_STORAGE_ACCOUNT_NAME;
    const accountKey = process.env.AZURE_STORAGE_ACCOUNT_KEY;
    if (!accountName || !accountKey) {
        throw new Error('חסרים AZURE_STORAGE_ACCOUNT_NAME / AZURE_STORAGE_ACCOUNT_KEY');
    }
    return { accountName, accountKey };
}

/** מעלה קובץ ל-Azure ומחזיר suffix לקישור עם SAS (כמו ב-Python) */
export async function uploadTemplateBlob(
    blobName: string,
    fileBuffer: Buffer,
    options: { isDownload?: boolean; originalFilename?: string; contentType?: string } = {},
): Promise<string> {
    const { accountName, accountKey } = getCredentials();
    const { isDownload = false, originalFilename = 'file', contentType } = options;

    const credential = new StorageSharedKeyCredential(accountName, accountKey);
    const blobServiceClient = new BlobServiceClient(
        `https://${accountName}.blob.core.windows.net`,
        credential,
    );
    const blobClient = blobServiceClient
        .getContainerClient(CONTAINER_NAME)
        .getBlockBlobClient(blobName);

    const resolvedType =
        contentType ??
        (originalFilename.toLowerCase().endsWith('.pdf')
            ? 'application/pdf'
            : 'application/octet-stream');

    await blobClient.uploadData(fileBuffer, {
        blobHTTPHeaders: isDownload
            ? undefined
            : {
                  blobContentType: resolvedType,
                  blobContentDisposition: `inline; filename="${originalFilename}"`,
              },
    });

    const sasToken = generateBlobSASQueryParameters(
        {
            containerName: CONTAINER_NAME,
            blobName,
            permissions: BlobSASPermissions.parse('r'),
            expiresOn: new Date(Date.now() + 10080 * 60 * 1000),
        },
        credential,
    ).toString();

    return `${encodeURIComponent(blobName)}?${sasToken}`;
}

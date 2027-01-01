import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} belum diatur`);
  return v;
};

let client: S3Client | null = null;
const s3 = () =>
  (client ??= new S3Client({
    region: 'auto',
    // R2 menolak parameter checksum otomatis SDK terbaru pada URL presigned.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    endpoint: `https://${need('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: need('R2_ACCESS_KEY_ID'), secretAccessKey: need('R2_SECRET_ACCESS_KEY') },
  }));
const bucket = () => need('R2_BUCKET');

/** URL sementara untuk upload langsung dari browser ke R2 (tidak lewat Vercel). */
export const presignPut = (key: string, contentType: string, size: number) =>
  getSignedUrl(
    s3(),
    new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType, ContentLength: size, CacheControl: 'public, max-age=31536000, immutable' }),
    { expiresIn: 60 * 60 },
  );

export const putObject = (key: string, body: Buffer, contentType: string) =>
  s3().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: body, ContentType: contentType, CacheControl: 'public, max-age=31536000, immutable' }));

/** Ambil isi file lewat server, untuk media yang tidak boleh punya alamat publik (foto instant). */
export async function getObjectBytes(key: string): Promise<Uint8Array> {
  const res = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
  return res.Body!.transformToByteArray();
}

export const deleteObject = (key: string) => s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));

export async function objectExists(key: string) {
  try {
    await s3().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return true;
  } catch {
    return false;
  }
}

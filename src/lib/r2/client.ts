import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() ?? '';
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() ?? '';
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() ?? '';
  const bucketName = process.env.R2_BUCKET_NAME?.trim() ?? '';
  const publicUrl = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.trim() ?? '').replace(/\/$/, '');

  return { accountId, accessKeyId, secretAccessKey, bucketName, publicUrl };
}

export function isR2Configured(): boolean {
  const cfg = getR2Config();
  return Boolean(
    cfg.accountId && cfg.accessKeyId && cfg.secretAccessKey && cfg.bucketName,
  );
}

let cachedR2Client: S3Client | null = null;

function getR2Client(): S3Client {
  if (!cachedR2Client) {
    const cfg = getR2Config();
    cachedR2Client = new S3Client({
      region: 'auto',
      endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
    });
  }
  return cachedR2Client;
}

export function getR2PublicUrl(key: string): string {
  const { publicUrl, bucketName, accountId } = getR2Config();
  const cleanKey = key.replace(/^\/+/, '');
  if (publicUrl) {
    return `${publicUrl}/${cleanKey}`;
  }
  return `https://${bucketName}.${accountId}.r2.dev/${cleanKey}`;
}

export async function uploadToR2(
  key: string,
  body: Uint8Array | Buffer,
  contentType: string,
): Promise<{ key: string; url: string }> {
  const cfg = getR2Config();
  if (!isR2Configured()) {
    throw new Error('Cloudflare R2 is not configured.');
  }
  const client = getR2Client();
  const cleanKey = key.replace(/^\/+/, '');

  await client.send(
    new PutObjectCommand({
      Bucket: cfg.bucketName,
      Key: cleanKey,
      Body: body,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    }),
  );

  return { key: cleanKey, url: getR2PublicUrl(cleanKey) };
}

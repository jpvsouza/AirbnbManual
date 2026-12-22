import crypto from 'crypto';
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env, isR2Configured } from '../../config/env';
import { AppError } from '../../utils/AppError';
import { MediaPurpose } from '../../models/MediaAsset';

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
};

let r2ClientInstance: S3Client | null = null;

function getR2Client(): S3Client {
  if (!isR2Configured) {
    throw AppError.badRequest(
      'Cloudflare R2 não está configurado no servidor. Defina R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY e R2_BUCKET_NAME no .env.'
    );
  }
  if (!r2ClientInstance) {
    r2ClientInstance = new S3Client({
      region: 'auto',
      endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      },
    });
  }
  return r2ClientInstance;
}

export function validateMediaUpload(contentType: string, sizeBytes: number) {
  const ext = ALLOWED_MIME_EXTENSIONS[contentType];
  if (!ext) {
    throw AppError.badRequest(
      `Tipo de arquivo não suportado: ${contentType}. Permitidos: JPEG, PNG, WEBP, AVIF, SVG.`
    );
  }

  const maxBytes = env.R2_MAX_UPLOAD_MB * 1024 * 1024;
  if (sizeBytes <= 0 || sizeBytes > maxBytes) {
    throw AppError.badRequest(
      `Tamanho do arquivo inválido. Limite máximo: ${env.R2_MAX_UPLOAD_MB} MB.`
    );
  }

  return ext;
}

export function buildR2ObjectKey(tenantId: string, purpose: MediaPurpose, ext: string): string {
  const uid = crypto.randomUUID();
  return `tenants/${tenantId}/${purpose}/${uid}.${ext}`;
}

export function buildPublicUrl(key: string): string {
  if (env.R2_PUBLIC_BASE_URL) {
    const cleanBase = env.R2_PUBLIC_BASE_URL.replace(/\/+$/, '');
    return `${cleanBase}/${key}`;
  }
  return `https://${env.R2_BUCKET_NAME}.${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${key}`;
}

export async function createPresignedUploadUrl(params: {
  tenantId: string;
  purpose: MediaPurpose;
  contentType: string;
  sizeBytes: number;
}): Promise<{
  key: string;
  uploadUrl: string;
  publicUrl: string;
  expiresInSeconds: number;
}> {
  const ext = validateMediaUpload(params.contentType, params.sizeBytes);
  const key = buildR2ObjectKey(params.tenantId, params.purpose, ext);
  const client = getR2Client();
  const expiresInSeconds = 300;

  const command = new PutObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: key,
    ContentType: params.contentType,
    ContentLength: params.sizeBytes,
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: expiresInSeconds,
  });

  return {
    key,
    uploadUrl,
    publicUrl: buildPublicUrl(key),
    expiresInSeconds,
  };
}

export async function deleteR2Object(key: string): Promise<void> {
  if (!isR2Configured) return;
  const client = getR2Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: env.R2_BUCKET_NAME,
      Key: key,
    })
  );
}

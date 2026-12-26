import { getR2PublicUrl, isR2Configured, uploadToR2 } from '@/lib/r2/client';

export interface StoredAsset {
  key: string;
  url: string;
}

export interface StoragePort {
  isConfigured(): boolean;
  putAsset(key: string, body: Uint8Array | Buffer, contentType: string): Promise<StoredAsset>;
  getPublicUrl(key: string): string;
}

export class CloudflareR2StorageAdapter implements StoragePort {
  isConfigured(): boolean {
    return isR2Configured();
  }

  async putAsset(
    key: string,
    body: Uint8Array | Buffer,
    contentType: string,
  ): Promise<StoredAsset> {
    return uploadToR2(key, body, contentType);
  }

  getPublicUrl(key: string): string {
    return getR2PublicUrl(key);
  }
}

export const storagePort: StoragePort = new CloudflareR2StorageAdapter();

import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'

import { s3Storage } from '@payloadcms/storage-s3'
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'

import { siteStorage } from '@pravahaone/core/storage'

/**
 * This site's file storage, by `STORAGE_PROVIDER` (`siteStorage`). A site
 * that never uses S3 or Vercel Blob may drop it here and its package.
 */
export const storage = siteStorage({
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
  s3Storage,
  vercelBlobStorage,
})

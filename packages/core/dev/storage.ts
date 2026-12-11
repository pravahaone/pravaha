import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'

import { s3Storage } from '@payloadcms/storage-s3'

import { siteStorage } from '../src/storage/site-storage'

/**
 * The suites' storage: a site's S3 wiring (`siteStorage`), against the
 * stand-in bucket the suites name in the S3 variables; none keeps the
 * files on disk.
 */
export const storage = siteStorage({
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
  s3Storage,
})

# R2's S3 credentials from an account token: the key id is the token's id
# and the secret is the SHA-256 of its value, in lower-case hex.

output "s3_endpoint" {
  description = "The account's S3 endpoint: S3_ENDPOINT."
  value       = local.s3_endpoint
}

output "public_bucket" {
  description = "S3_PUBLIC_BUCKET."
  value       = cloudflare_r2_bucket.this["public"].name
}

output "private_bucket" {
  description = "S3_PRIVATE_BUCKET."
  value       = cloudflare_r2_bucket.this["private"].name
}

output "assets_url" {
  description = "ASSETS_URL: the public bucket on its own hostname."
  value       = "https://${cloudflare_r2_custom_domain.public.domain}"
}

output "app_credentials" {
  description = "The application's key pair: read, write and delete in both buckets, nothing else."
  sensitive   = true
  value = {
    access_key_id     = cloudflare_account_token.app.id
    secret_access_key = sha256(cloudflare_account_token.app.value)
  }
}

output "backup_reader_credentials" {
  description = "The backup's key pair: reads both buckets and writes nothing."
  sensitive   = true
  value = {
    access_key_id     = cloudflare_account_token.backup_reader.id
    secret_access_key = sha256(cloudflare_account_token.backup_reader.value)
  }
}

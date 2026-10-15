output "buckets" {
  description = "The buckets, their endpoint and the public hostname."
  value = {
    endpoint   = module.storage.s3_endpoint
    public     = module.storage.public_bucket
    private    = module.storage.private_bucket
    assets_url = module.storage.assets_url
    backup     = module.backup.backup_bucket
  }
}

# What infra/backup/restore-buckets.sh reads, as shell exports, for
# `eval "$(… output -raw restore_env)"`: the restore writes with the
# application's own pair and reads the copies with the workflow's key.
output "restore_env" {
  description = "The restore's environment, as shell exports."
  sensitive   = true
  value = join("\n", [
    for name, value in {
      SOURCE_ENDPOINT          = module.storage.s3_endpoint
      SOURCE_ACCESS_KEY_ID     = module.storage.app_credentials.access_key_id
      SOURCE_SECRET_ACCESS_KEY = module.storage.app_credentials.secret_access_key
      SOURCE_PUBLIC_BUCKET     = module.storage.public_bucket
      SOURCE_PRIVATE_BUCKET    = module.storage.private_bucket
      BACKUP_BUCKET            = module.backup.backup_bucket
      BACKUP_KEY_ID            = module.backup.restore_credentials.key_id
      BACKUP_KEY               = module.backup.restore_credentials.key
      BACKUP_CRYPT_PASSWORD    = var.backup_crypt_password
      BACKUP_CRYPT_SALT        = var.backup_crypt_salt
    } : "export ${name}='${replace(value, "'", "'\\''")}'"
  ])
}

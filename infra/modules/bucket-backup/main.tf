# A nightly copy of both buckets in Backblaze B2, made by a scheduled
# workflow in the site's repository. B2 keeps every version: a file
# deleted or replaced in a bucket is hidden in the copy and kept for
# retention_days. The workflow's key can add and hide files but not delete
# a version, so a leaked key cannot erase the history.

resource "b2_bucket" "backup" {
  bucket_name = var.backup_bucket
  bucket_type = "allPrivate"

  default_server_side_encryption {
    mode      = "SSE-B2"
    algorithm = "AES256"
  }

  lifecycle_rules {
    file_name_prefix                                       = ""
    days_from_hiding_to_deleting                           = var.retention_days
    days_from_starting_to_canceling_unfinished_large_files = 7
  }
}

resource "b2_application_key" "workflow" {
  key_name     = "${var.backup_bucket}-workflow"
  bucket_ids   = [b2_bucket.backup.bucket_id]
  capabilities = ["listBuckets", "listFiles", "readFiles", "writeFiles"]
}

locals {
  secrets = {
    SOURCE_ENDPOINT          = var.source_buckets.endpoint
    SOURCE_ACCESS_KEY_ID     = var.source_credentials.access_key_id
    SOURCE_SECRET_ACCESS_KEY = var.source_credentials.secret_access_key
    BACKUP_KEY_ID            = b2_application_key.workflow.application_key_id
    BACKUP_KEY               = b2_application_key.workflow.application_key
    BACKUP_CRYPT_PASSWORD    = var.crypt_password
    BACKUP_CRYPT_SALT        = var.crypt_salt
  }

  variables = {
    SOURCE_PUBLIC_BUCKET  = var.source_buckets.public
    SOURCE_PRIVATE_BUCKET = var.source_buckets.private
    BACKUP_BUCKET         = b2_bucket.backup.bucket_name
  }
}

# The names are written out: for_each refuses keys drawn from a sensitive
# value.
resource "github_actions_secret" "backup" {
  for_each = toset([
    "SOURCE_ENDPOINT",
    "SOURCE_ACCESS_KEY_ID",
    "SOURCE_SECRET_ACCESS_KEY",
    "BACKUP_KEY_ID",
    "BACKUP_KEY",
    "BACKUP_CRYPT_PASSWORD",
    "BACKUP_CRYPT_SALT",
  ])

  repository  = var.github_repository
  secret_name = each.key
  value       = local.secrets[each.key]
}

resource "github_actions_variable" "backup" {
  for_each = local.variables

  repository    = var.github_repository
  variable_name = each.key
  value         = each.value
}

# Planned and applied against stand-in providers: what each resource is
# given, never what Backblaze or GitHub do with it.

mock_provider "b2" {
  mock_resource "b2_bucket" {
    defaults = {
      bucket_id = "bucket-0001"
    }
  }

  mock_resource "b2_application_key" {
    defaults = {
      application_key_id = "key-id"
      application_key    = "key-secret"
    }
  }
}

mock_provider "github" {}

variables {
  backup_bucket  = "example-org-storage-backup"
  retention_days = 90
  source_buckets = {
    endpoint = "https://account.r2.cloudflarestorage.com"
    public   = "example-media"
    private  = "example-private"
  }
  source_credentials = {
    access_key_id     = "reader-id"
    secret_access_key = "reader-secret"
  }
  crypt_password    = "a-generated-passphrase-of-length"
  crypt_salt        = "a-generated-salt-of-some-length"
  github_repository = "example-site"
}

run "history_is_kept" {
  command = apply

  assert {
    condition     = b2_bucket.backup.bucket_type == "allPrivate"
    error_message = "The copies are never public."
  }

  assert {
    condition     = b2_bucket.backup.lifecycle_rules[0].days_from_hiding_to_deleting == 90 && b2_bucket.backup.lifecycle_rules[0].file_name_prefix == ""
    error_message = "A deleted or replaced file stays recoverable for the retention period, then goes."
  }

  assert {
    condition     = b2_bucket.backup.lifecycle_rules[0].days_from_uploading_to_hiding == null
    error_message = "A file still in the bucket is never hidden by age."
  }

  assert {
    condition     = b2_bucket.backup.default_server_side_encryption[0].mode == "SSE-B2"
    error_message = "Backblaze encrypts what it stores."
  }
}

run "the_workflow_cannot_erase_history" {
  command = apply

  assert {
    condition     = !contains(b2_application_key.workflow.capabilities, "deleteFiles")
    error_message = "The workflow's key cannot delete a version."
  }

  assert {
    condition     = b2_application_key.workflow.capabilities == toset(["listBuckets", "listFiles", "readFiles", "writeFiles"])
    error_message = "The workflow's key lists, reads, adds and hides files, and nothing else."
  }

  assert {
    condition     = b2_application_key.workflow.bucket_ids == toset(["bucket-0001"])
    error_message = "The workflow's key reaches the backup bucket alone."
  }
}

run "the_workflow_is_given_what_it_reads" {
  command = apply

  assert {
    condition = toset(keys(github_actions_secret.backup)) == toset([
      "SOURCE_ENDPOINT", "SOURCE_ACCESS_KEY_ID", "SOURCE_SECRET_ACCESS_KEY",
      "BACKUP_KEY_ID", "BACKUP_KEY", "BACKUP_CRYPT_PASSWORD", "BACKUP_CRYPT_SALT",
    ])
    error_message = "Every credential the workflow reads is a repository secret."
  }

  assert {
    condition     = github_actions_secret.backup["SOURCE_SECRET_ACCESS_KEY"].value == "reader-secret" && github_actions_secret.backup["BACKUP_KEY"].value == "key-secret"
    error_message = "The secrets carry the reader's pair and the workflow's key."
  }

  assert {
    condition     = alltrue([for secret in github_actions_secret.backup : secret.repository == "example-site"])
    error_message = "The secrets are the site repository's."
  }

  assert {
    condition = {
      for name, variable in github_actions_variable.backup : name => variable.value
      } == {
      SOURCE_PUBLIC_BUCKET  = "example-media"
      SOURCE_PRIVATE_BUCKET = "example-private"
      BACKUP_BUCKET         = "example-org-storage-backup"
    }
    error_message = "The bucket names are plain repository variables."
  }
}

run "a_short_passphrase_is_refused" {
  command = plan

  variables {
    crypt_password = "short"
  }

  expect_failures = [var.crypt_password]
}

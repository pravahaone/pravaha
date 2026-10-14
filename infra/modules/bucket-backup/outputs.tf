output "backup_bucket" {
  description = "The B2 bucket that holds the copies."
  value       = b2_bucket.backup.bucket_name
}

output "restore_credentials" {
  description = "The workflow's B2 key, which also reads every version for a restore."
  sensitive   = true
  value = {
    key_id = b2_application_key.workflow.application_key_id
    key    = b2_application_key.workflow.application_key
  }
}

output "workflow_variables" {
  description = "The repository variables the workflow reads: the buckets it copies and the one it copies to."
  value       = { for name, variable in github_actions_variable.backup : name => variable.value }
}

output "source_access_key_id" {
  description = "Which key the workflow reads the buckets with."
  sensitive   = true
  value       = github_actions_secret.backup["SOURCE_ACCESS_KEY_ID"].value
}

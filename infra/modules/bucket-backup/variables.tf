variable "backup_bucket" {
  description = "The Backblaze B2 bucket the copies go to. B2 bucket names are unique across every B2 account, so choose one no one else holds (\"example-org-storage-backup\")."
  type        = string

  validation {
    condition     = can(regex("^[a-zA-Z0-9-]{6,50}$", var.backup_bucket)) && !startswith(lower(var.backup_bucket), "b2-")
    error_message = "A B2 bucket name is 6 to 50 letters, digits and hyphens, and does not start with b2-."
  }
}

variable "retention_days" {
  description = "How long a file deleted or replaced in a bucket stays recoverable from the backup."
  type        = number
  default     = 90

  validation {
    condition     = var.retention_days >= 1
    error_message = "retention_days is at least one day."
  }
}

variable "source_buckets" {
  description = "The buckets copied: the public one as it is, the private one encrypted before it leaves the runner."
  type = object({
    endpoint = string
    public   = string
    private  = string
  })
}

variable "source_credentials" {
  description = "A key pair that reads both buckets and writes neither."
  sensitive   = true
  type = object({
    access_key_id     = string
    secret_access_key = string
  })
}

variable "crypt_password" {
  description = "The passphrase the private bucket's copy is encrypted with. It is kept outside every system the backup protects (the organization's password manager): without it the copy cannot be read."
  type        = string
  sensitive   = true

  validation {
    condition     = length(var.crypt_password) >= 24
    error_message = "crypt_password is at least 24 characters; generate it, do not choose it."
  }
}

variable "crypt_salt" {
  description = "The second passphrase rclone's crypt salts with, kept beside crypt_password."
  type        = string
  sensitive   = true

  validation {
    condition     = length(var.crypt_salt) >= 24
    error_message = "crypt_salt is at least 24 characters; generate it, do not choose it."
  }
}

variable "github_repository" {
  description = "The repository whose scheduled workflow runs the backup (its name, without the owner)."
  type        = string
}

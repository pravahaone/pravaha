# What names the site's own accounts and hosts is in
# terraform.tfvars; the three secrets below come from the environment
# (TF_VAR_state_passphrase and the two backup ones), never from a file.

variable "name" {
  description = "The site's short name, used in bucket and token names (\"example\")."
  type        = string
}

variable "cloudflare_account_id" {
  description = "The Cloudflare account that holds the buckets and the state bucket."
  type        = string
}

variable "zone_name" {
  description = "The organization's zone on Cloudflare (\"example.org\")."
  type        = string
}

variable "site_origin" {
  description = "The site's origin, where the admin sends uploads from (\"https://www.example.org\")."
  type        = string
}

variable "assets_host" {
  description = "The public bucket's hostname (\"media.example.org\")."
  type        = string
}

variable "vercel_team" {
  description = "The Vercel team that owns the project (its slug or id)."
  type        = string
}

variable "vercel_project" {
  description = "The Vercel project's name."
  type        = string
}

variable "github_owner" {
  description = "The GitHub account or organization that owns the site's repository."
  type        = string
}

variable "github_repository" {
  description = "The site's repository, which runs the nightly backup."
  type        = string
}

variable "backup_bucket" {
  description = "The B2 bucket for the copies; B2 names are unique across every account."
  type        = string
}

variable "backup_retention_days" {
  description = "How long a deleted or replaced file stays recoverable."
  type        = number
  default     = 90
}

variable "zone_custom_rules" {
  description = "The zone's other WAF custom rules, carried so the apply keeps them."
  type = list(object({
    ref         = string
    description = string
    expression  = string
    action      = string
    enabled     = optional(bool, true)
  }))
  default = []
}

variable "state_passphrase" {
  description = "Encrypts the state and saved plans."
  type        = string
  sensitive   = true
}

variable "backup_crypt_password" {
  description = "Encrypts the private bucket's copy."
  type        = string
  sensitive   = true
}

variable "backup_crypt_salt" {
  description = "Salts the private bucket's copy."
  type        = string
  sensitive   = true
}

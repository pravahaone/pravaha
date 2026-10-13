variable "name" {
  description = "The site's short name, used in the names of the tokens this makes (\"example\")."
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9][a-z0-9-]{1,40}[a-z0-9]$", var.name))
    error_message = "name is lower-case letters, digits and hyphens."
  }
}

variable "account_id" {
  description = "The Cloudflare account that holds the buckets."
  type        = string
}

variable "zone_name" {
  description = "The organization's zone on Cloudflare (\"example.org\"); the Free plan is enough."
  type        = string
}

variable "public_bucket" {
  description = "The bucket for files anyone may fetch (the media library), served from assets_host."
  type        = string
}

variable "private_bucket" {
  description = "The bucket for files the application hands out by signed URL (members' documents, album photos, publication files)."
  type        = string
}

variable "location" {
  description = "Where R2 keeps the buckets: a location hint (enam, wnam, weur, eeur, apac, oc). Eastern North America sits beside Vercel's iad1 and Neon's us-east-1."
  type        = string
  default     = "enam"

  validation {
    condition     = contains(["apac", "eeur", "enam", "oc", "weur", "wnam"], var.location)
    error_message = "location is one of apac, eeur, enam, oc, weur, wnam."
  }
}

variable "assets_host" {
  description = "The public bucket's hostname in the zone (\"media.example.org\"): the application's ASSETS_URL."
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9.-]+$", var.assets_host))
    error_message = "assets_host is a bare hostname, with no scheme or path."
  }
}

variable "upload_origins" {
  description = "The origins whose pages send files straight to either bucket: the site's own, where the admin is (\"https://www.example.org\")."
  type        = list(string)

  validation {
    condition     = length(var.upload_origins) > 0 && alltrue([for origin in var.upload_origins : can(regex("^https://[a-z0-9.-]+(:[0-9]+)?$", origin))])
    error_message = "Each upload origin is https://host, with no path or trailing slash."
  }
}

variable "additional_custom_rules" {
  description = "The zone's other WAF custom rules. A zone has one list of custom rules, and this module writes the whole list, so a rule made elsewhere must be carried here or the apply removes it."
  type = list(object({
    ref         = string
    description = string
    expression  = string
    action      = string
    enabled     = optional(bool, true)
  }))
  default = []
}

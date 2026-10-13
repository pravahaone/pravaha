# The two buckets an S3 site of Pravaha stores its uploads in, and
# everything around them: the browser's direct uploads (CORS), the public
# bucket's hostname, no r2.dev address on either, the zone's rule that keeps
# a browser's untouched original off the public hostname, and the two keys
# that read them (the application's, and the backup's, which only reads).

data "cloudflare_zone" "site" {
  filter = {
    name = var.zone_name
  }
}

# Looked up by name over the whole list: the API's own name filter wants the
# name URL-encoded, and a name read back from the list needs nothing.
data "cloudflare_account_api_token_permission_groups_list" "all" {
  account_id = var.account_id
  max_items  = 2000
}

locals {
  buckets = {
    public  = var.public_bucket
    private = var.private_bucket
  }

  s3_endpoint = "https://${var.account_id}.r2.cloudflarestorage.com"

  permission_group_ids = {
    for name in ["Workers R2 Storage Bucket Item Read", "Workers R2 Storage Bucket Item Write"] :
    name => [for group in data.cloudflare_account_api_token_permission_groups_list.all.result : group.id if group.name == name]
  }

  # A token's reach: these two buckets and no other in the account.
  bucket_scope = jsonencode({
    for bucket in values(local.buckets) :
    "com.cloudflare.edge.r2.bucket.${var.account_id}_default_${bucket}" => "*"
  })

  # Payload names a processed image from its detected type, in lower case
  # (jpg, png, webp, gif, avif, tif); any other spelling on the public host
  # is a browser's original that a failure left behind.
  unprocessed_original = trimspace(<<-EOT
    http.host eq "${var.assets_host}" and (
      http.request.uri.path wildcard "*.jpeg" or
      http.request.uri.path wildcard "*.tiff" or
      http.request.uri.path strict wildcard "*.JPG" or
      http.request.uri.path strict wildcard "*.PNG" or
      http.request.uri.path strict wildcard "*.WEBP" or
      http.request.uri.path strict wildcard "*.GIF" or
      http.request.uri.path strict wildcard "*.AVIF" or
      http.request.uri.path strict wildcard "*.TIF")
  EOT
  )
}

# R2 refuses to delete a bucket that still holds objects, so a plan that
# would replace one fails at the API rather than emptying it.
resource "cloudflare_r2_bucket" "this" {
  for_each = local.buckets

  account_id = var.account_id
  name       = each.value
  location   = var.location
}

# The admin's upload is one PUT from the browser to a presigned URL, with
# the headers Payload's upload instructions name; downloads need no rule.
resource "cloudflare_r2_bucket_cors" "this" {
  for_each = cloudflare_r2_bucket.this

  account_id  = var.account_id
  bucket_name = each.value.name
  rules = [{
    id = "direct-upload"
    allowed = {
      origins = var.upload_origins
      methods = ["PUT"]
      headers = ["Content-Type", "If-None-Match"]
    }
    max_age_seconds = 3600
  }]
}

resource "cloudflare_r2_custom_domain" "public" {
  account_id  = var.account_id
  bucket_name = cloudflare_r2_bucket.this["public"].name
  domain      = var.assets_host
  zone_id     = data.cloudflare_zone.site.id
  enabled     = true
  min_tls     = "1.2"
}

# The r2.dev address is rate-limited and outside the zone's rules.
resource "cloudflare_r2_managed_domain" "off" {
  for_each = cloudflare_r2_bucket.this

  account_id  = var.account_id
  bucket_name = each.value.name
  enabled     = false
}

# A declared list replaces the bucket's rules, so R2's own default (abort
# a multipart upload left unfinished for seven days) is stated here.
resource "cloudflare_r2_bucket_lifecycle" "this" {
  for_each = cloudflare_r2_bucket.this

  account_id  = var.account_id
  bucket_name = each.value.name
  rules = [{
    id         = "abort-unfinished-uploads"
    enabled    = true
    conditions = { prefix = "" }
    abort_multipart_uploads_transition = {
      condition = { type = "Age", max_age = 604800 }
    }
  }]
}

resource "cloudflare_ruleset" "custom_rules" {
  zone_id     = data.cloudflare_zone.site.id
  name        = "default"
  description = "The zone's WAF custom rules"
  kind        = "zone"
  phase       = "http_request_firewall_custom"
  rules = concat(
    [{
      ref         = "unprocessed_original"
      description = "Public bucket: refuse a file name Payload never writes for a processed image"
      expression  = local.unprocessed_original
      action      = "block"
      enabled     = true
    }],
    [for rule in var.additional_custom_rules : {
      ref         = rule.ref
      description = rule.description
      expression  = rule.expression
      action      = rule.action
      enabled     = rule.enabled
    }],
  )
}

resource "cloudflare_account_token" "app" {
  account_id = var.account_id
  name       = "${var.name}-app-storage"
  policies = [{
    effect = "allow"
    permission_groups = [
      { id = one(local.permission_group_ids["Workers R2 Storage Bucket Item Read"]) },
      { id = one(local.permission_group_ids["Workers R2 Storage Bucket Item Write"]) },
    ]
    resources = local.bucket_scope
  }]

  lifecycle {
    precondition {
      condition     = alltrue([for ids in values(local.permission_group_ids) : length(ids) == 1])
      error_message = "The account's permission groups did not include exactly one each of the R2 bucket item read and write groups."
    }
  }
}

resource "cloudflare_account_token" "backup_reader" {
  account_id = var.account_id
  name       = "${var.name}-backup-reader"
  policies = [{
    effect = "allow"
    permission_groups = [
      { id = one(local.permission_group_ids["Workers R2 Storage Bucket Item Read"]) },
    ]
    resources = local.bucket_scope
  }]
}

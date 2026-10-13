# Planned and applied against a stand-in provider: what each resource is
# given, never what Cloudflare does with it.

mock_provider "cloudflare" {
  mock_data "cloudflare_zone" {
    defaults = {
      id = "0123456789abcdef0123456789abcdef"
    }
  }

  mock_data "cloudflare_account_api_token_permission_groups_list" {
    defaults = {
      result = [
        for group in [
          ["group-zone-read", "Zone Read"],
          ["group-item-read", "Workers R2 Storage Bucket Item Read"],
          ["group-item-write", "Workers R2 Storage Bucket Item Write"],
          ["group-storage-write", "Workers R2 Storage Write"],
          ] : {
          id            = group[0]
          name          = group[1]
          category      = "R2"
          is_selectable = true
          scopes        = ["com.cloudflare.api.account"]
        }
      ]
    }
  }

  mock_resource "cloudflare_account_token" {
    defaults = {
      id    = "token-id"
      value = "token-value"
    }
  }
}

variables {
  name           = "example"
  account_id     = "fedcba9876543210fedcba9876543210"
  zone_name      = "example.org"
  public_bucket  = "example-media"
  private_bucket = "example-private"
  assets_host    = "media.example.org"
  upload_origins = ["https://www.example.org"]
}

run "buckets" {
  command = apply

  assert {
    condition     = cloudflare_r2_bucket.this["public"].name == "example-media" && cloudflare_r2_bucket.this["private"].name == "example-private"
    error_message = "The two buckets carry the names given."
  }

  assert {
    condition     = alltrue([for bucket in cloudflare_r2_bucket.this : bucket.location == "enam"])
    error_message = "Both buckets default to Eastern North America."
  }

  assert {
    condition     = cloudflare_r2_custom_domain.public.bucket_name == "example-media" && cloudflare_r2_custom_domain.public.domain == "media.example.org" && cloudflare_r2_custom_domain.public.zone_id == "0123456789abcdef0123456789abcdef"
    error_message = "Only the public bucket has a hostname, in the organization's zone."
  }

  assert {
    condition     = length(cloudflare_r2_managed_domain.off) == 2 && alltrue([for domain in cloudflare_r2_managed_domain.off : domain.enabled == false])
    error_message = "Neither bucket answers on r2.dev."
  }

  assert {
    condition     = output.assets_url == "https://media.example.org" && output.s3_endpoint == "https://fedcba9876543210fedcba9876543210.r2.cloudflarestorage.com"
    error_message = "The application's ASSETS_URL and S3_ENDPOINT."
  }
}

run "direct_uploads" {
  command = plan

  assert {
    condition = alltrue([for cors in cloudflare_r2_bucket_cors.this : (
      length(cors.rules) == 1 &&
      cors.rules[0].allowed.methods == tolist(["PUT"]) &&
      cors.rules[0].allowed.origins == tolist(["https://www.example.org"]) &&
      cors.rules[0].allowed.headers == tolist(["Content-Type", "If-None-Match"])
    )])
    error_message = "Each bucket lets the site's own pages PUT, with the headers Payload's upload instructions send, and nothing else."
  }
}

run "original_refused_on_the_public_host" {
  command = plan

  assert {
    condition     = cloudflare_ruleset.custom_rules.phase == "http_request_firewall_custom" && cloudflare_ruleset.custom_rules.zone_id == "0123456789abcdef0123456789abcdef"
    error_message = "The rule is one of the zone's custom rules."
  }

  assert {
    condition     = startswith(cloudflare_ruleset.custom_rules.rules[0].expression, "http.host eq \"media.example.org\" and (")
    error_message = "The rule applies to the public bucket's hostname only."
  }

  assert {
    condition = alltrue([for spelling in ["wildcard \"*.jpeg\"", "wildcard \"*.tiff\"", "strict wildcard \"*.JPG\"", "strict wildcard \"*.TIF\""] :
    strcontains(cloudflare_ruleset.custom_rules.rules[0].expression, spelling)])
    error_message = "The rule names the spellings Payload never writes."
  }

  assert {
    condition     = !strcontains(cloudflare_ruleset.custom_rules.rules[0].expression, "\"*.jpg\"") && !strcontains(cloudflare_ruleset.custom_rules.rules[0].expression, "\"*.png\"")
    error_message = "The rule never refuses a processed image's own spelling."
  }

  assert {
    condition     = cloudflare_ruleset.custom_rules.rules[0].action == "block" && length(cloudflare_ruleset.custom_rules.rules) == 1
    error_message = "One blocking rule, when the zone has no others."
  }
}

run "other_rules_kept" {
  command = plan

  variables {
    additional_custom_rules = [{
      ref         = "admin_from_abroad"
      description = "Challenge the admin from outside the country"
      expression  = "starts_with(http.request.uri.path, \"/admin\") and ip.src.country ne \"US\""
      action      = "managed_challenge"
    }]
  }

  assert {
    condition     = length(cloudflare_ruleset.custom_rules.rules) == 2 && cloudflare_ruleset.custom_rules.rules[1].ref == "admin_from_abroad" && cloudflare_ruleset.custom_rules.rules[1].enabled
    error_message = "A rule the zone already had is written back after Pravaha's."
  }
}

run "keys" {
  command = apply

  assert {
    condition = (
      jsondecode(cloudflare_account_token.app.policies[0].resources) == {
        "com.cloudflare.edge.r2.bucket.fedcba9876543210fedcba9876543210_default_example-media"   = "*"
        "com.cloudflare.edge.r2.bucket.fedcba9876543210fedcba9876543210_default_example-private" = "*"
      }
    )
    error_message = "The application's token reaches the two buckets and no other."
  }

  assert {
    condition     = toset([for group in cloudflare_account_token.app.policies[0].permission_groups : group.id]) == toset(["group-item-read", "group-item-write"])
    error_message = "The application reads and writes objects, and administers nothing."
  }

  assert {
    condition     = [for group in cloudflare_account_token.backup_reader.policies[0].permission_groups : group.id] == ["group-item-read"]
    error_message = "The backup only reads."
  }

  assert {
    condition     = output.app_credentials.access_key_id == "token-id" && output.app_credentials.secret_access_key == sha256("token-value")
    error_message = "The S3 pair is the token's id and the SHA-256 of its value."
  }
}

run "a_bad_origin_is_refused" {
  command = plan

  variables {
    upload_origins = ["https://www.example.org/"]
  }

  expect_failures = [var.upload_origins]
}

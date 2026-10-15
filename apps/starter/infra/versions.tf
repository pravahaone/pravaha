terraform {
  required_version = ">= 1.10.0"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.27"
    }
    vercel = {
      source  = "vercel/vercel"
      version = "~> 5.21"
    }
    b2 = {
      source  = "backblaze/b2"
      version = "~> 0.14"
    }
    github = {
      source  = "integrations/github"
      version = "~> 6.13"
    }
  }

  # The state lives in an R2 bucket made once, outside this configuration,
  # so no apply can remove what holds it; the bucket, key and endpoint are
  # in backend.hcl, the credentials in the environment
  # (infra/scripts/tofu.mjs derives them from the Cloudflare token).
  backend "s3" {
    region                      = "auto"
    use_path_style              = true
    use_lockfile                = true
    skip_credentials_validation = true
    skip_metadata_api_check     = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_s3_checksum            = true
  }

  # The state holds every key this configuration makes, so it and every
  # saved plan are encrypted before they leave the machine, and an
  # unencrypted state is refused.
  encryption {
    key_provider "pbkdf2" "state" {
      passphrase = var.state_passphrase
    }

    method "aes_gcm" "state" {
      keys = key_provider.pbkdf2.state
    }

    state {
      method   = method.aes_gcm.state
      enforced = true
    }

    plan {
      method   = method.aes_gcm.state
      enforced = true
    }
  }
}

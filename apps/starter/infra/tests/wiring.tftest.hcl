# The modules wired together, against stand-in providers: each key goes
# where it belongs, and only there.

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
          ["group-item-read", "Workers R2 Storage Bucket Item Read"],
          ["group-item-write", "Workers R2 Storage Bucket Item Write"],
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
}

mock_provider "vercel" {
  mock_data "vercel_project" {
    defaults = {
      id = "prj_0001"
    }
  }
}

mock_provider "b2" {
  mock_resource "b2_application_key" {
    defaults = {
      application_key_id = "backup-key-id"
      application_key    = "backup-key"
    }
  }
}

mock_provider "github" {}

override_resource {
  target = module.storage.cloudflare_account_token.app
  values = {
    id    = "app-token-id"
    value = "app-token-value"
  }
}

override_resource {
  target = module.storage.cloudflare_account_token.backup_reader
  values = {
    id    = "reader-token-id"
    value = "reader-token-value"
  }
}

variables {
  name                  = "example"
  cloudflare_account_id = "fedcba9876543210fedcba9876543210"
  zone_name             = "example.org"
  site_origin           = "https://www.example.org"
  assets_host           = "media.example.org"
  vercel_team           = "example-team"
  vercel_project        = "example-site"
  github_owner          = "example-org"
  github_repository     = "example-site"
  backup_bucket         = "example-org-storage-backup"
  state_passphrase      = "a-state-passphrase-for-the-test-run"
  backup_crypt_password = "a-crypt-passphrase-for-the-test-run"
  backup_crypt_salt     = "a-crypt-salt-for-the-test-run-only"
}

run "keys_go_where_they_belong" {
  command = apply

  assert {
    condition = (
      module.site_env.variables["S3_ACCESS_KEY_ID"] == "app-token-id" &&
      module.site_env.variables["S3_SECRET_ACCESS_KEY"] == sha256("app-token-value")
    )
    error_message = "The site gets the application's pair."
  }

  assert {
    condition     = module.backup.source_access_key_id == "reader-token-id"
    error_message = "The backup workflow gets the reader's pair, which cannot write."
  }

  assert {
    condition = module.backup.workflow_variables == {
      SOURCE_PUBLIC_BUCKET  = "example-media"
      SOURCE_PRIVATE_BUCKET = "example-private"
      BACKUP_BUCKET         = "example-org-storage-backup"
    }
    error_message = "The workflow copies the site's two buckets."
  }

  assert {
    condition = (
      strcontains(output.restore_env, "export SOURCE_ACCESS_KEY_ID='app-token-id'\n") &&
      strcontains(output.restore_env, "export BACKUP_KEY='backup-key'\n") &&
      !strcontains(output.restore_env, "reader-token-id")
    )
    error_message = "A restore writes with the application's pair and reads the copies with the workflow's key."
  }

  assert {
    condition     = output.buckets.assets_url == "https://media.example.org"
    error_message = "The public bucket answers on the assets host."
  }
}

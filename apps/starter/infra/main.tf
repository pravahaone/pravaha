# The reference site's infrastructure: its buckets, the variables the
# application reads them with, and their nightly copy. A site copies
# this directory to apps/<org>/infra and changes terraform.tfvars and
# backend.hcl; the modules stay upstream's.
#
# Each provider reads its credential from the environment:
# CLOUDFLARE_API_TOKEN, VERCEL_API_TOKEN, B2_APPLICATION_KEY_ID with
# B2_APPLICATION_KEY, and GITHUB_TOKEN.

provider "cloudflare" {}

provider "vercel" {
  team = var.vercel_team
}

provider "b2" {}

provider "github" {
  owner = var.github_owner
}

module "storage" {
  source = "../../../infra/modules/r2-storage"

  name                    = var.name
  account_id              = var.cloudflare_account_id
  zone_name               = var.zone_name
  public_bucket           = "${var.name}-media"
  private_bucket          = "${var.name}-private"
  assets_host             = var.assets_host
  upload_origins          = [var.site_origin]
  additional_custom_rules = var.zone_custom_rules
}

module "site_env" {
  source = "../../../infra/modules/vercel-storage-env"

  project = var.vercel_project
  storage = {
    endpoint       = module.storage.s3_endpoint
    public_bucket  = module.storage.public_bucket
    private_bucket = module.storage.private_bucket
    assets_url     = module.storage.assets_url
  }
  credentials = module.storage.app_credentials
}

module "backup" {
  source = "../../../infra/modules/bucket-backup"

  backup_bucket  = var.backup_bucket
  retention_days = var.backup_retention_days
  source_buckets = {
    endpoint = module.storage.s3_endpoint
    public   = module.storage.public_bucket
    private  = module.storage.private_bucket
  }
  source_credentials = module.storage.backup_reader_credentials
  crypt_password     = var.backup_crypt_password
  crypt_salt         = var.backup_crypt_salt
  github_repository  = var.github_repository
}

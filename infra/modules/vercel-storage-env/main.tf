# The storage variables `@pravahaone/core/env` reads, set on the Vercel
# project. Variables this does not name are left alone; a variable set by
# hand under one of these names must be removed before the first apply.
# A deployment reads its variables when it is built, so a change here
# reaches the site with the next production deployment.

data "vercel_project" "site" {
  name = var.project
}

locals {
  plain = {
    STORAGE_PROVIDER  = "s3"
    S3_ENDPOINT       = var.storage.endpoint
    S3_REGION         = "auto"
    S3_PUBLIC_BUCKET  = var.storage.public_bucket
    S3_PRIVATE_BUCKET = var.storage.private_bucket
    ASSETS_URL        = var.storage.assets_url
  }
}

resource "vercel_project_environment_variables" "storage" {
  project_id = data.vercel_project.site.id
  variables = concat(
    [for key, value in local.plain : {
      key       = key
      value     = value
      target    = var.targets
      sensitive = false
    }],
    [
      {
        key       = "S3_ACCESS_KEY_ID"
        value     = var.credentials.access_key_id
        target    = var.targets
        sensitive = true
      },
      {
        key       = "S3_SECRET_ACCESS_KEY"
        value     = var.credentials.secret_access_key
        target    = var.targets
        sensitive = true
      },
    ],
  )
}

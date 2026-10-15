# Planned and applied against a stand-in provider.

mock_provider "vercel" {
  mock_data "vercel_project" {
    defaults = {
      id = "prj_0001"
    }
  }
}

variables {
  project = "example-site"
  storage = {
    endpoint       = "https://account.r2.cloudflarestorage.com"
    public_bucket  = "example-media"
    private_bucket = "example-private"
    assets_url     = "https://media.example.org"
  }
  credentials = {
    access_key_id     = "app-id"
    secret_access_key = "app-secret"
  }
}

run "what_the_application_reads" {
  command = apply

  assert {
    condition = {
      for variable in vercel_project_environment_variables.storage.variables : variable.key => variable.value
      } == {
      STORAGE_PROVIDER     = "s3"
      S3_ENDPOINT          = "https://account.r2.cloudflarestorage.com"
      S3_REGION            = "auto"
      S3_PUBLIC_BUCKET     = "example-media"
      S3_PRIVATE_BUCKET    = "example-private"
      ASSETS_URL           = "https://media.example.org"
      S3_ACCESS_KEY_ID     = "app-id"
      S3_SECRET_ACCESS_KEY = "app-secret"
    }
    error_message = "Every storage variable the application reads, and no other."
  }

  assert {
    condition = toset([
      for variable in vercel_project_environment_variables.storage.variables : variable.key if variable.sensitive
    ]) == toset(["S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"])
    error_message = "The key pair is sensitive: Vercel never shows it again."
  }

  assert {
    condition     = alltrue([for variable in vercel_project_environment_variables.storage.variables : variable.target == toset(["production"])])
    error_message = "Production alone writes to the buckets."
  }

  assert {
    condition     = vercel_project_environment_variables.storage.project_id == "prj_0001"
    error_message = "The variables are the named project's."
  }
}

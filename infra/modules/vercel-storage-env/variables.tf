variable "project" {
  description = "The Vercel project's name."
  type        = string
}

variable "targets" {
  description = "The environments that store uploads in the buckets. Production alone by default: a preview keeps its uploads on its own disk and never writes to production's buckets."
  type        = list(string)
  default     = ["production"]
}

variable "storage" {
  description = "Where the buckets are: the S3 endpoint, both bucket names and the public bucket's URL."
  type = object({
    endpoint       = string
    public_bucket  = string
    private_bucket = string
    assets_url     = string
  })
}

variable "credentials" {
  description = "The application's key pair for both buckets."
  sensitive   = true
  type = object({
    access_key_id     = string
    secret_access_key = string
  })
}

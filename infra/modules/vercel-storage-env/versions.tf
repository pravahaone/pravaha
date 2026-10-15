terraform {
  required_version = ">= 1.10.0"

  required_providers {
    vercel = {
      source  = "vercel/vercel"
      version = "~> 5.21"
    }
  }
}

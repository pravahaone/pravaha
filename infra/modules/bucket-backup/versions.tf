terraform {
  required_version = ">= 1.10.0"

  required_providers {
    b2 = {
      source  = "backblaze/b2"
      version = "~> 0.14"
    }
    github = {
      source  = "integrations/github"
      version = "~> 6.13"
    }
  }
}

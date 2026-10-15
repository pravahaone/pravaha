output "variables" {
  description = "The variables set on the project, by name."
  sensitive   = true
  value       = { for variable in vercel_project_environment_variables.storage.variables : variable.key => variable.value }
}

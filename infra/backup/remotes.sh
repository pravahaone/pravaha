# shellcheck shell=sh
# rclone's remotes for the backup and the restore, defined from the
# environment so no configuration file holds a key:
#   source  the buckets (R2's S3 endpoint)
#   backup  the backup bucket (Backblaze B2)
#   sealed  the private bucket's copy, encrypted under backup:<bucket>/private
# A remote whose type is already set is left as it is, which is how a test
# stands a local directory in for B2.

# No configuration file is read: every remote is the environment's.
export RCLONE_CONFIG=/dev/null

export RCLONE_CONFIG_SOURCE_TYPE="${RCLONE_CONFIG_SOURCE_TYPE:-s3}"
export RCLONE_CONFIG_SOURCE_PROVIDER="${RCLONE_CONFIG_SOURCE_PROVIDER:-Cloudflare}"
export RCLONE_CONFIG_SOURCE_REGION=auto
export RCLONE_CONFIG_SOURCE_ENDPOINT="$SOURCE_ENDPOINT"
export RCLONE_CONFIG_SOURCE_ACCESS_KEY_ID="$SOURCE_ACCESS_KEY_ID"
export RCLONE_CONFIG_SOURCE_SECRET_ACCESS_KEY="$SOURCE_SECRET_ACCESS_KEY"
# A key scoped to its buckets may not ask whether a bucket exists.
export RCLONE_CONFIG_SOURCE_NO_CHECK_BUCKET=true

export RCLONE_CONFIG_BACKUP_TYPE="${RCLONE_CONFIG_BACKUP_TYPE:-b2}"
export RCLONE_CONFIG_BACKUP_ACCOUNT="${BACKUP_KEY_ID:-}"
export RCLONE_CONFIG_BACKUP_KEY="${BACKUP_KEY:-}"

export RCLONE_CONFIG_SEALED_TYPE=crypt
export RCLONE_CONFIG_SEALED_REMOTE="backup:$BACKUP_BUCKET/private"
RCLONE_CONFIG_SEALED_PASSWORD="$(printf '%s' "$BACKUP_CRYPT_PASSWORD" | rclone obscure -)"
RCLONE_CONFIG_SEALED_PASSWORD2="$(printf '%s' "$BACKUP_CRYPT_SALT" | rclone obscure -)"
export RCLONE_CONFIG_SEALED_PASSWORD RCLONE_CONFIG_SEALED_PASSWORD2

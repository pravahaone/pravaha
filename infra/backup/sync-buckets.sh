#!/bin/sh
# shellcheck source-path=SCRIPTDIR
# Copies the site's two buckets into the backup bucket: the public one
# as it is, the private one encrypted on this machine before any byte
# leaves it. A file deleted or replaced at the source becomes an older
# version in the backup, which keeps it for its retention period.
#
# Reads, as the workflow's secrets and variables name them:
#   SOURCE_ENDPOINT, SOURCE_ACCESS_KEY_ID, SOURCE_SECRET_ACCESS_KEY
#   SOURCE_PUBLIC_BUCKET, SOURCE_PRIVATE_BUCKET
#   BACKUP_BUCKET, BACKUP_KEY_ID, BACKUP_KEY
#   BACKUP_CRYPT_PASSWORD, BACKUP_CRYPT_SALT
# A run stops and fails after MAX_DELETE deletions in either copy: a bucket
# emptied by mistake is an alarm, not a sync, and what was hidden before
# the stop is still in the backup's history.
set -eu

: "${SOURCE_ENDPOINT:?}" "${SOURCE_ACCESS_KEY_ID:?}" "${SOURCE_SECRET_ACCESS_KEY:?}"
: "${SOURCE_PUBLIC_BUCKET:?}" "${SOURCE_PRIVATE_BUCKET:?}"
: "${BACKUP_BUCKET:?}" "${BACKUP_CRYPT_PASSWORD:?}" "${BACKUP_CRYPT_SALT:?}"

. "$(dirname "$0")/remotes.sh"

rclone sync "source:$SOURCE_PUBLIC_BUCKET" "backup:$BACKUP_BUCKET/public" \
  --fast-list --max-delete "${MAX_DELETE:-500}" --stats-one-line --stats 0
rclone sync "source:$SOURCE_PRIVATE_BUCKET" sealed: \
  --fast-list --max-delete "${MAX_DELETE:-500}" --stats-one-line --stats 0

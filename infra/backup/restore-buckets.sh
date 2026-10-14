#!/bin/sh
# shellcheck source-path=SCRIPTDIR
# Puts the buckets back as the backup held them at a moment: every file
# that existed then is copied back, and nothing newer in a bucket is
# deleted (a copy, never a sync). Restore the database to the same moment:
# its documents name the files.
#
# Usage: sh infra/backup/restore-buckets.sh <RFC 3339 time> [public|private|both] [path]
#   path, if given, restores the files under it in that bucket alone (an
#   upload's files share one folder, `<prefix>/<key>/`, in one bucket).
#
# Reads what `tofu output -raw restore_env` prints (the application's own
# key pair, which can write, is SOURCE_ACCESS_KEY_ID and
# SOURCE_SECRET_ACCESS_KEY there). RESTORE_PUBLIC_BUCKET and
# RESTORE_PRIVATE_BUCKET send the files to other buckets instead, for a
# drill.
set -eu

usage='usage: restore-buckets.sh <RFC 3339 time> [public|private|both] [path]'
at="${1:?$usage}"
which="${2:-both}"
path="${3:-}"
case "$which" in
public | private) ;;
both) [ -z "$path" ] || { echo "$usage: a path names one bucket" >&2; exit 2; } ;;
*) echo "$usage" >&2; exit 2 ;;
esac

: "${SOURCE_ENDPOINT:?}" "${SOURCE_ACCESS_KEY_ID:?}" "${SOURCE_SECRET_ACCESS_KEY:?}"
: "${SOURCE_PUBLIC_BUCKET:?}" "${SOURCE_PRIVATE_BUCKET:?}"
: "${BACKUP_BUCKET:?}" "${BACKUP_CRYPT_PASSWORD:?}" "${BACKUP_CRYPT_SALT:?}"

. "$(dirname "$0")/remotes.sh"

# B2 shows the bucket as it was at that moment, and refuses every write.
export RCLONE_B2_VERSION_AT="$at"

if [ "$which" != private ]; then
  rclone copy "backup:$BACKUP_BUCKET/public/$path" \
    "source:${RESTORE_PUBLIC_BUCKET:-$SOURCE_PUBLIC_BUCKET}/$path" --stats-one-line --stats 0
fi
if [ "$which" != public ]; then
  rclone copy "sealed:$path" \
    "source:${RESTORE_PRIVATE_BUCKET:-$SOURCE_PRIVATE_BUCKET}/$path" --stats-one-line --stats 0
fi

#!/usr/bin/env bash
set -Eeuo pipefail

umask 077

readonly APP_DIR="/opt/dd"
readonly NVME_DIR="${APP_DIR}/backups/daily"
readonly USB_MOUNT="/data"
readonly USB_EXPECTED_UUID="e86cda4d-1338-4f1f-b975-9d0373d618c7"
readonly USB_DIR="${USB_MOUNT}/backups/dd/daily"
readonly RETENTION_MINUTES=43200
readonly COMPOSE_FILE="${APP_DIR}/docker-compose.prod.yml"

nvme_partial=""
usb_partial=""

cleanup_partials() {
  if [[ -n "${nvme_partial}" && -e "${nvme_partial}" ]]; then
    rm -f -- "${nvme_partial}"
  fi
  if [[ -n "${usb_partial}" && -e "${usb_partial}" ]]; then
    rm -f -- "${usb_partial}"
  fi
}
trap cleanup_partials EXIT

log() {
  printf '%s %s\n' "$(date --iso-8601=seconds)" "$*"
}

rotate_backups() {
  local directory="$1"
  find "${directory}" -maxdepth 1 -type f \
    -name 'dd-postgres_*.dump' -mmin "+${RETENTION_MINUTES}" \
    -print -delete
}

mkdir -p -- "${NVME_DIR}"
exec 9>"${NVME_DIR}/.backup.lock"
if ! flock -n 9; then
  log "Another DD backup is already running; exiting."
  exit 75
fi

timestamp="$(date +%Y%m%dT%H%M%S%z)"
filename="dd-postgres_${timestamp}.dump"
nvme_file="${NVME_DIR}/${filename}"
nvme_partial="$(mktemp "${NVME_DIR}/.${filename}.partial.XXXXXX")"

log "Creating compressed PostgreSQL dump on NVMe: ${nvme_file}"
docker compose -f "${COMPOSE_FILE}" exec -T db sh -lc \
  'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --compress=9' \
  > "${nvme_partial}"

if [[ ! -s "${nvme_partial}" ]]; then
  log "Backup failed: the PostgreSQL dump is empty."
  exit 1
fi

partial_basename="$(basename "${nvme_partial}")"
docker compose -f "${COMPOSE_FILE}" exec -T db \
  pg_restore --list "/backups/daily/${partial_basename}" >/dev/null

chmod 600 -- "${nvme_partial}"
mv -- "${nvme_partial}" "${nvme_file}"
nvme_partial=""
rotate_backups "${NVME_DIR}"

mounted_uuid="$(findmnt -rn -M "${USB_MOUNT}" -o UUID || true)"
if [[ "${mounted_uuid}" != "${USB_EXPECTED_UUID}" ]]; then
  log "USB copy failed: ${USB_MOUNT} is not the expected filesystem UUID ${USB_EXPECTED_UUID}."
  exit 1
fi

mkdir -p -- "${USB_DIR}"
usb_file="${USB_DIR}/${filename}"
usb_partial="$(mktemp "${USB_DIR}/.${filename}.partial.XXXXXX")"

log "Copying validated dump to USB: ${usb_file}"
cp -- "${nvme_file}" "${usb_partial}"
if ! cmp -s -- "${nvme_file}" "${usb_partial}"; then
  log "USB copy failed: the copied dump differs from the NVMe source."
  exit 1
fi

chmod 600 -- "${usb_partial}"
mv -- "${usb_partial}" "${usb_file}"
usb_partial=""
sync "${usb_file}"
rotate_backups "${USB_DIR}"

checksum="$(sha256sum "${nvme_file}" | awk '{print $1}')"
log "Backup complete: ${filename} sha256=${checksum}"

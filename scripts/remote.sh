# Shared SSH helpers for scripts/deploy.sh and scripts/build-apk.sh (source this file).
#
# Keepalives make a dead connection fail within a minute instead of hanging forever, and uploads go
# through `ssh cat` with a checksum check and retries: large scp transfers from some home networks
# stall silently.

SERVER="${SERVER:-ubuntu@13.53.151.186}"
SSH_KEY="${SSH_KEY:-$ROOT/selfeng.pem}"
SSH_OPTS=(-i "$SSH_KEY" -o StrictHostKeyChecking=no -o ConnectTimeout=20
          -o ServerAliveInterval=15 -o ServerAliveCountMax=4 -o BatchMode=yes)
SSH=(ssh "${SSH_OPTS[@]}" "$SERVER")

# upload <local file> <remote path>: copies with a checksum check, up to 4 attempts.
upload() {
  local src="$1" dest="$2" want got attempt
  want="$(md5sum "$src" | cut -d' ' -f1)"
  for attempt in 1 2 3 4; do
    got="$(timeout 600 "${SSH[@]}" "cat > '$dest.part' && md5sum '$dest.part' | cut -d' ' -f1" < "$src" || true)"
    if [ "$got" = "$want" ]; then
      "${SSH[@]}" "mv '$dest.part' '$dest'"
      return 0
    fi
    echo "   upload attempt $attempt failed (checksum '${got:-none}'), retrying..." >&2
    sleep $((attempt * 5))
  done
  echo "upload of $src failed" >&2
  return 1
}

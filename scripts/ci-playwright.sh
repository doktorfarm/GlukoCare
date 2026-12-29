#!/usr/bin/env bash
# CI only (GitHub Actions, Ubuntu runner): installs one Playwright browser and the system packages it needs.
# Usage: scripts/ci-playwright.sh chromium|webkit
# The install sometimes hung until the job's limit (PR 54, PR 59: no test ran), so each part is cut after 3 minutes
# and tried up to three times. The system packages come from apt-get run as root: a timeout that is not root cannot
# stop it, and the apt-get left behind held the dpkg lock, so the next tries failed at once ("Could not get lock").
# Here the timeout itself runs as root (it stops the whole process group, apt-get included), apt waits for a held
# lock instead of failing, and between tries a leftover apt-get is stopped and dpkg is set straight.
set -u
engine=${1:?chromium or webkit}
echo 'DPkg::Lock::Timeout "120";' | sudo tee /etc/apt/apt.conf.d/99-glukocare-lock >/dev/null

settle(){
  sudo pkill -x apt-get || true
  for _ in $(seq 60); do sudo fuser /var/lib/dpkg/lock-frontend /var/lib/dpkg/lock >/dev/null 2>&1 || break; sleep 1; done
  sudo dpkg --configure -a || true
}
try3(){ # what, then the command (with its own timeout)
  local what=$1; shift
  for n in 1 2 3; do
    "$@" && return 0
    echo "::warning::$what: try $n did not finish"; settle
  done
  echo "::error::$what: three tries did not finish"; return 1
}

# The browser itself goes to the user's cache (restored by actions/cache when it is there; then this is quick).
try3 "playwright install $engine" timeout -k 10 180 npx playwright install "$engine" || exit 1
try3 "playwright install-deps $engine" sudo env "PATH=$PATH" timeout -k 10 180 npx playwright install-deps "$engine" || exit 1

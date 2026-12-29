#!/bin/sh
# Lean Visual Lab (LEANOR) — universal installer.
#
#   curl -fsSL https://leanor.pages.dev/install.sh | sh
#
# Options (environment variables):
#   LEANOR_VERSION=v0.3.2   install this release instead of the latest one
#   LEANOR_DRY_RUN=1        show what would be done, change nothing
#
# The script finds the package for this system in the GitHub release,
# checks its SHA-256 against the .sha256 file published next to it, then
# installs it. Today only Debian/Ubuntu amd64 has a package; macOS and
# Windows are recognised so that the same command works once their
# packages are added to the release (see asset_name below).

set -eu

REPO="jeanpierrenouhailler-dot/leanor"
RELEASES_URL="https://github.com/$REPO/releases"
API_URL="https://api.github.com/repos/$REPO/releases"

DRY_RUN="${LEANOR_DRY_RUN:-0}"

if [ -t 1 ]; then
  BOLD="$(printf '\033[1m')"; GREEN="$(printf '\033[32m')"; YELLOW="$(printf '\033[33m')"
  RED="$(printf '\033[31m')"; RESET="$(printf '\033[0m')"
else
  BOLD=""; GREEN=""; YELLOW=""; RED=""; RESET=""
fi

info() { printf '%s==>%s %s\n' "$BOLD" "$RESET" "$*"; }
ok() { printf '%s✔%s %s\n' "$GREEN" "$RESET" "$*"; }
warn() { printf '%s!%s %s\n' "$YELLOW" "$RESET" "$*" >&2; }
fail() { printf '%s✘ %s%s\n' "$RED" "$*" "$RESET" >&2; exit 1; }

run() {
  if [ "$DRY_RUN" = "1" ]; then
    printf '  [simulation] %s\n' "$*"
  else
    "$@"
  fi
}

need() { command -v "$1" >/dev/null 2>&1 || fail "La commande « $1 » est nécessaire."; }

detect_platform() {
  os="$(uname -s)"
  arch="$(uname -m)"
  case "$arch" in
    x86_64 | amd64) arch="amd64" ;;
    aarch64 | arm64) arch="arm64" ;;
  esac
  case "$os" in
    Linux)
      if command -v apt-get >/dev/null 2>&1 && command -v dpkg >/dev/null 2>&1; then
        platform="debian"
      else
        platform="linux-other"
      fi
      ;;
    Darwin) platform="macos" ;;
    MINGW* | MSYS* | CYGWIN*) platform="windows" ;;
    *) platform="unknown" ;;
  esac
}

# Name of the release file for a platform, or nothing when there is none yet.
# To support a new system, publish its file in the release and add it here.
asset_name() {
  number="${1#v}"
  case "$platform-$arch" in
    debian-amd64) echo "Lean.Visual.Lab_${number}_amd64.deb" ;;
    # macos-arm64)   echo "Lean.Visual.Lab_${number}_aarch64.dmg" ;;
    # macos-amd64)   echo "Lean.Visual.Lab_${number}_x64.dmg" ;;
    # windows-amd64) echo "Lean.Visual.Lab_${number}_x64-setup.exe" ;;
    *) echo "" ;;
  esac
}

latest_tag() {
  curl -fsSL -H 'Accept: application/vnd.github+json' "$API_URL/latest" |
    sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1
}

# Compares the file's SHA-256 with the first word of its .sha256 file, whatever
# file name or path that line carries.
sha256_check() {
  expected="$(awk '{ print tolower($1); exit }' "$2")"
  if command -v sha256sum >/dev/null 2>&1; then
    actual="$(sha256sum "$1" | awk '{ print $1 }')"
  elif command -v shasum >/dev/null 2>&1; then
    actual="$(shasum -a 256 "$1" | awk '{ print $1 }')"
  else
    fail "Ni sha256sum ni shasum : impossible de vérifier le paquet."
  fi
  [ -n "$expected" ] && [ "$expected" = "$actual" ]
}

install_package() {
  file="$1"
  case "$platform" in
    debian)
      sudo_cmd=""
      if [ "$(id -u)" -ne 0 ]; then
        need sudo
        sudo_cmd="sudo"
      fi
      info "Installation avec apt (votre mot de passe peut être demandé)"
      run $sudo_cmd apt-get install -y "./$file"
      ;;
    macos)
      run open "$file"
      ;;
    windows)
      run cmd //c start "" "$file"
      ;;
  esac
}

check_prerequisites() {
  if command -v node >/dev/null 2>&1; then
    ok "Node.js $(node --version) trouvé"
  else
    warn "Node.js est nécessaire au service local de l'application : https://nodejs.org (version 22 ou plus)."
  fi
  if command -v elan >/dev/null 2>&1 || [ -x "$HOME/.elan/bin/elan" ]; then
    ok "Elan (Lean 4) trouvé"
  else
    warn "Lean 4 est nécessaire pour vérifier les preuves. Installez Elan :"
    warn "  curl https://elan.lean-lang.org/elan-init.sh -sSf | sh"
  fi
}

main() {
  need curl
  need uname
  detect_platform
  info "Système détecté : $platform ($arch)"

  tag="${LEANOR_VERSION:-}"
  if [ -z "$tag" ]; then
    tag="$(latest_tag)" || true
    [ -n "$tag" ] || fail "Impossible de lire la dernière version sur GitHub ($API_URL/latest)."
  fi
  case "$tag" in v*) ;; *) tag="v$tag" ;; esac
  info "Version : $tag"

  file="$(asset_name "$tag")"
  if [ -z "$file" ]; then
    case "$platform" in
      macos) warn "Pas encore de paquet macOS pour Lean Visual Lab." ;;
      windows) warn "Pas encore de paquet Windows pour Lean Visual Lab." ;;
      linux-other) warn "Seuls Debian et Ubuntu (apt) ont un paquet pour l'instant." ;;
      *) warn "Ce système ($platform, $arch) n'a pas de paquet pour l'instant." ;;
    esac
    warn "Les paquets disponibles sont listés sur $RELEASES_URL"
    warn "Vous pouvez aussi lancer l'application depuis les sources : https://github.com/$REPO#-démarrage-rapide"
    exit 1
  fi

  base="$RELEASES_URL/download/$tag"
  tmp="$(mktemp -d 2>/dev/null || mktemp -d -t leanor)"
  trap 'rm -rf "$tmp"' EXIT INT TERM
  cd "$tmp"

  info "Téléchargement de $file"
  if [ -t 2 ]; then progress="--progress-bar"; else progress="-sS"; fi
  curl -fL $progress -o "$file" "$base/$file" || fail "Téléchargement impossible : $base/$file"
  curl -fsSL -o "$file.sha256" "$base/$file.sha256" || fail "Fichier de vérification introuvable : $base/$file.sha256"

  info "Vérification de l'empreinte SHA-256"
  sha256_check "$file" "$file.sha256" || fail "L'empreinte ne correspond pas : paquet refusé."
  ok "Empreinte vérifiée"

  install_package "$file"
  if [ "$DRY_RUN" = "1" ]; then
    ok "Simulation terminée : rien n'a été installé."
  else
    ok "Lean Visual Lab $tag est installé. Lancez-le depuis le menu ou avec : lean-visual-lab-desktop"
  fi
  check_prerequisites
}

main "$@"

# App-specific Nix: a flake-parts module imported by flake.nix when present.
{ ... }:
{
  perSystem =
    { ... }:
    {
      # Conventional-commit enforcement lives in .pre-commit-config.yaml (`committed`, a
      # commit-msg hook), but a hook only runs once `prek install` has put it in .git/hooks
      # — which was a manual per-clone step nobody had done, so non-conforming messages
      # reached CI's pr-policy. Install both hooks on entering the dev shell instead.
      # Idempotent, quiet, and never fatal: a shell that cannot run it still opens.
      devenv.shells.default.enterShell = ''
        if [ -d .git ] && { [ ! -x .git/hooks/commit-msg ] || [ ! -x .git/hooks/pre-commit ]; }; then
          prek install >/dev/null 2>&1 \
            && echo "git hooks installed (pre-commit, commit-msg)" \
            || echo "warning: could not install git hooks; run 'prek install'" >&2
        fi
      '';
    };
}

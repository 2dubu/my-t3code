# Prints the T3 Code app bundle to use. `MY_T3CODE_APP` overrides the search.
find_t3_app() {
  if [ -n "${MY_T3CODE_APP:-}" ]; then
    [ -d "$MY_T3CODE_APP" ] && echo "$MY_T3CODE_APP" && return 0
    return 1
  fi

  for candidate in \
    "/Applications/T3 Code.app" \
    "/Applications/T3 Code (Beta).app" \
    "$HOME/Applications/T3 Code.app" \
    "$HOME/Applications/T3 Code (Beta).app"; do
    if [ -d "$candidate" ]; then
      echo "$candidate"
      return 0
    fi
  done

  return 1
}

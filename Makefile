# Installs my-t3code on this Mac. Safe to run again; Sync My T3 Code does after pulling.
ROOT := $(abspath $(dir $(lastword $(MAKEFILE_LIST))))
CONFIG := $(HOME)/.config/my-t3code/config
export PATH := /opt/homebrew/bin:/usr/local/bin:$(PATH)

.PHONY: setup setup-raycast config

setup: config
	@"$(ROOT)/apply.sh"
	@"$(ROOT)/launcher/install.sh"
	@$(MAKE) --no-print-directory setup-raycast
	@echo
	@echo "On a new Mac, drag ~/Applications/My T3 Code.app to the Dock in place of T3 Code."

# `ray develop` registers the extension with Raycast when its build finishes, and the
# extension stays registered after the dev server stops, so it runs only until then.
setup-raycast: config
	@cd "$(ROOT)/raycast" && npm ci --no-audit --no-fund
	@# The icon is T3 Code's own, taken from the installed app rather than kept in this repository.
	@mkdir -p "$(ROOT)/raycast/assets" && . "$(ROOT)/launcher/find-app.sh" && app=$$(find_t3_app) && \
	  icon=$$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIconFile' "$$app/Contents/Info.plist") && \
	  sips -s format png -Z 512 "$$app/Contents/Resources/$${icon%.icns}.icns" --out "$(ROOT)/raycast/assets/icon.png" >/dev/null
	@cd "$(ROOT)/raycast" && log=$$(mktemp) && \
	  { ./node_modules/.bin/ray develop -I > "$$log" 2>&1 & pid=$$!; \
	    for _ in $$(seq 1 120); do \
	      grep -q "built extension successfully" "$$log" && break; \
	      kill -0 $$pid 2>/dev/null || break; \
	      sleep 1; \
	    done; \
	    sleep 2; kill $$pid 2>/dev/null; wait $$pid 2>/dev/null; \
	    if grep -q "built extension successfully" "$$log"; then rm -f "$$log"; echo "Registered the Raycast extension"; \
	    else cat "$$log"; rm -f "$$log"; echo "Could not register the Raycast extension. Open Raycast, sign in, and run make setup-raycast again." >&2; exit 1; fi; }

# The launcher app and the Raycast extension find this checkout and Node.js through this file.
config:
	@. "$(ROOT)/launcher/find-app.sh" && find_t3_app >/dev/null || { echo "Install T3 Code in Applications and open it once." >&2; exit 1; }
	@command -v node >/dev/null || { echo "Node.js 22.18 or later is required." >&2; exit 1; }
	@mkdir -p "$(dir $(CONFIG))"
	@printf 'MY_T3CODE_ROOT="%s"\nMY_T3CODE_NODE="%s"\n' "$(ROOT)" "$$(command -v node)" > "$(CONFIG)"

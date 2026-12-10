# Installs my-t3code on this Mac: `setup` for the theme and the launcher app, and `setup-raycast`
# for the Raycast extension, for those who use Raycast. Both are safe to run again. Once the
# extension is set up, `setup` brings it up to date too, which is how Sync My T3 Code updates itself.
ROOT := $(abspath $(dir $(lastword $(MAKEFILE_LIST))))
CONFIG := $(HOME)/.config/my-t3code/config
export PATH := /opt/homebrew/bin:/usr/local/bin:$(PATH)

.PHONY: setup setup-raycast config

setup: config
	@"$(ROOT)/apply.sh"
	@"$(ROOT)/launcher/install.sh"
	@echo
	@echo "Open My T3 Code from Spotlight, or drag ~/Applications/My T3 Code.app to the Dock in place of T3 Code."
	@if [ -d "$(ROOT)/raycast/node_modules" ]; then \
	  $(MAKE) --no-print-directory -f "$(ROOT)/Makefile" setup-raycast; \
	else \
	  echo "For the Raycast commands, run: make setup-raycast"; \
	fi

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

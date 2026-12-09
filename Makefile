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
	@echo "On a new Mac, finish with two one-time steps:"
	@echo "  1. In Raycast, run Import Extension and select $(ROOT)/raycast."
	@echo "  2. Drag ~/Applications/My T3 Code.app to the Dock in place of T3 Code."

setup-raycast: config
	@cd "$(ROOT)/raycast" && npm ci --no-audit --no-fund && npm run install:local

# The launcher app and the Raycast extension find this checkout and Node.js through this file.
config:
	@. "$(ROOT)/launcher/find-app.sh" && find_t3_app >/dev/null || { echo "Install T3 Code in Applications and open it once." >&2; exit 1; }
	@command -v node >/dev/null || { echo "Node.js 22.18 or later is required." >&2; exit 1; }
	@mkdir -p "$(dir $(CONFIG))"
	@printf 'MY_T3CODE_ROOT="%s"\nMY_T3CODE_NODE="%s"\n' "$(ROOT)" "$$(command -v node)" > "$(CONFIG)"

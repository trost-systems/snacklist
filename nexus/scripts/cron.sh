#!/usr/bin/env bash
# The nightly publisher is retired. Refuse before reading host files or updating a checkout.
echo "Direct deployment is disabled. Nexus stays dormant." >&2
exit 2

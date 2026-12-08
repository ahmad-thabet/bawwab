# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem. Email the
maintainer (see the GitHub profile for the repository owner) with a
description and reproduction steps. You will get an acknowledgement
within a few days and a fix or a plan before any public disclosure.

## Scope notes for operators

- Operators are the data controller for guest data. Run your own
  privacy policy and terms (see "Reseller notes" in the README).
- Open tracking intentionally stores no IP addresses, user agents or
  cookies. Please keep it that way in forks.
- `SETUP_TOKEN` gates first-admin creation; `/setup` locks permanently
  once an admin exists.

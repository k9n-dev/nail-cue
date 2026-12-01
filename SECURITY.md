# Security policy

## Supported versions

Only the latest release receives security fixes.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private reporting instead:
[Report a vulnerability](https://github.com/d-koppenhagen/nail-cue/security/advisories/new).

Include the affected version, your platform, steps to reproduce and the impact you see. You can expect an acknowledgement within a few days. NailCue is maintained by one person in their spare time, so fixes may take longer.

## Scope notes

NailCue processes camera frames in memory only and must never store or send them. Anything that breaks that promise, weakens the IPC sender checks, the Content-Security-Policy or the network request filter is in scope and treated as a security issue.

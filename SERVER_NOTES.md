# Server notes (216.10.251.167)

Local notes only. Not committed. Last checked: 2026-12-08.

## Status: left as is (no changes made to the server)

## What was found
- Memory is healthy: 1.7Gi total, about 1.1Gi available, swap unused. `next-server` about 330MB. Nothing to clean.
- Bandwidth is negligible. About 154MB received and 16MB sent since boot (~2.5h uptime), but 3.8M tiny inbound packets against 21k outbound: probably internet background scans. Not a performance problem.
- Ports 22, 80 and 443 are open from outside.
- Outbound internet works: `ping 8.8.8.8` replies in about 26ms.
- `ping google.com` and `git pull` can hang. Cause is DNS, from `/etc/resolv.conf`:
  - First nameserver is `10.0.2.3` (hypervisor private DNS), which probably times out (about 5s per try) before falling back to `8.8.8.8`.
  - `options use-vc` forces DNS over TCP, which is slower.
- Active NetworkManager connection is named `System ens3`.
- The Cloudflare setup for the domain is unrelated to this. It only handles visitors, not the server's own lookups.

## Fix, if it hangs again (changes network config, easy to undo)
```
nmcli con mod "System ens3" ipv4.dns "1.1.1.1 8.8.8.8" ipv4.ignore-auto-dns yes
nmcli con up "System ens3"
cat /etc/resolv.conf
ping -c 3 google.com
```
Undo:
```
nmcli con mod "System ens3" ipv4.dns "" ipv4.ignore-auto-dns no
nmcli con up "System ens3"
```
If `use-vc` stays: `grep -ri use-vc /etc/NetworkManager /etc/cloud`

## SSH
- Host key changed (server rebuilt). Old `known_hosts` entries were removed with `ssh-keygen -R 216.10.251.167`.
- Login is root, set in `~/.ssh/config`.

## Optional hardening
- `lastb | wc -l` to see failed SSH logins. Consider fail2ban and `PasswordAuthentication no` once key login is confirmed.

## Deploy checklist for loyalty changes
1. `git pull`
2. Run migration `packages/database/migrations/0012_loyalty_fixed_points.sql`
3. `npm install && npm run build && pm2 restart all`

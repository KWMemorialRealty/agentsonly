# Ownership and Handoff Rules

Goal: the Agents Only site belongs to KW Memorial, not to any one person.
If the person who built it leaves, nothing stops working and nothing has to be rebuilt.

## The rules

1. **Business owns every account.** Each service is registered to the shared
   business login (thememorialmarketcenter@gmail.com, or a KWM-owned role
   address such as admin@ on the agents domain once it is set up). Never to a
   personal email.
2. **Two owners minimum.** Every account has at least two people with owner
   access, so one person leaving never locks anyone out.
3. **Individuals are members, not owners.** Personal logins (including
   Brandon's) are added as members/admins of the business account. Removing
   a person is a one-click change and takes nothing with them.
4. **Business pays.** Billing uses a business card/account, with invoices to a
   shared mailbox, never a personal card.
5. **No secrets in code or chat.** API keys live in each service's secret
   settings and in a shared password-manager vault that two owners can open.
6. **Everything rebuildable from the repo.** Database structure, email
   templates and site code live in the GitHub organization, not in anyone's
   head. Setting up again from scratch follows this repo.
7. **Data is portable.** A nightly database backup goes to storage the
   business owns, and agent/event/partner data can be exported as CSV at any
   time.
8. **Super users.** Two super user slots inside the site. Fill both with
   different people, and keep one of them a long-term broker/leadership role.

## Account checklist

| Service | Owner login | Second owner | Billing | Status |
|---|---|---|---|---|
| GitHub (org KWMemorialRealty) | business | TBD | n/a | check |
| Supabase (org "KW Memorial") | business | TBD | business card | not created |
| Cloudflare (Pages, R2, DNS) | thememorialmarketcenter@gmail.com | TBD | business card | exists |
| Resend (email) | thememorialmarketcenter team | TBD | business card | exists |
| Square (paid RSVPs) | business | TBD | n/a | later |
| GoDaddy (domain) | business | TBD | business card | later |
| Google (sign-in app, calendar) | business project | TBD | n/a | later |

## Handoff pack (kept up to date, one shared place)

- This file and a README showing how to rebuild the site.
- List of every account above and who the owners are.
- Where the secrets live (vault name, not the secrets).
- Renewal dates: domain, Supabase, Cloudflare, Resend.
- How to add or remove a super user, admin or content admin.
- How to restore from backup.

## When someone leaves

1. Mark them inactive in the site (access ends instantly).
2. Remove their member access in GitHub, Supabase, Cloudflare, Resend.
3. Rotate any keys they could see.
4. Confirm two owners remain on every account.

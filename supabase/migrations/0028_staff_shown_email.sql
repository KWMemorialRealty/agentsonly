-- Applied via MCP. Shared mailbox shown on staff cards (contacts.email is unique per person).
alter table public.contacts add column if not exists staff_email text;
-- Garret Brandt and John Fuentes: compliance@kwmemorial.com; legal questions: legal@kwmemorial.com (department_items row).

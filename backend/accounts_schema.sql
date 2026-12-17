create table public.accounts (
    public_id text primary key,
    role text not null check (role in ('student', 'owner')),
    normalized_identifier text not null,
    salt text not null,
    password_hash text not null,
    profile jsonb not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (role, normalized_identifier)
);

alter table public.accounts enable row level security;

create table public.messages (
    id text primary key,
    sender_id text not null references public.accounts(public_id) on delete cascade,
    recipient_id text not null references public.accounts(public_id) on delete cascade,
    text text not null check (char_length(text) between 1 and 2000),
    sent_at timestamptz not null default now()
);

alter table public.messages enable row level security;

create index messages_sender_id_idx on public.messages (sender_id);
create index messages_recipient_id_idx on public.messages (recipient_id);

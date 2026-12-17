create table public.bookings (
    id text primary key,
    student_id text not null,
    property_id text not null,
    status text not null check (status in ('pending', 'accepted', 'declined')),
    booking jsonb not null,
    created_at timestamptz not null default now(),
    status_updated_at timestamptz
);

alter table public.bookings enable row level security;

create index bookings_student_id_idx on public.bookings (student_id);
create index bookings_property_id_idx on public.bookings (property_id);

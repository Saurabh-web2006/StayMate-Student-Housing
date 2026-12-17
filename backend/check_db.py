import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"))

database_url = os.getenv("DATABASE_URL")
if not database_url:
    raise RuntimeError("DATABASE_URL is missing from backend/.env")

with psycopg.connect(database_url) as connection:
    with connection.cursor() as cursor:
        cursor.execute("select count(*) from public.properties")
        property_count = cursor.fetchone()[0]

print(f"Connected to Supabase. Properties currently in the table: {property_count}")

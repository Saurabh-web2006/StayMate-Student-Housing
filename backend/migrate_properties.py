import json
import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv
from psycopg.types.json import Jsonb

load_dotenv(Path(__file__).with_name(".env"))

database_url = os.getenv("DATABASE_URL")
if not database_url:
    raise RuntimeError("DATABASE_URL is missing from backend/.env")

project_root = Path(__file__).resolve().parent.parent
with (project_root / "db.json").open(encoding="utf-8") as file:
    listings = json.load(file).get("properties", [])

with psycopg.connect(database_url) as connection:
    with connection.cursor() as cursor:
        for listing in listings:
            cursor.execute(
                """
                insert into public.properties (id, listing)
                values (%s, %s)
                on conflict (id) do nothing
                """,
                (str(listing["id"]), Jsonb(listing)),
            )

        cursor.execute("select count(*) from public.properties")
        total_rows = cursor.fetchone()[0]

print(f"Imported local listings. Rows currently in Supabase: {total_rows}")

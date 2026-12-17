import os
from pathlib import Path
from uuid import uuid4

import psycopg
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from psycopg.types.json import Jsonb

load_dotenv(Path(__file__).with_name(".env"))
DATABASE_URL = os.getenv("DATABASE_URL")

app = FastAPI(title="StayMate API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://staymate-student-housing02.vercel.app",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


def connect_to_database():
    if not DATABASE_URL:
        raise RuntimeError("DATABASE_URL is missing from backend/.env")
    return psycopg.connect(DATABASE_URL)


@app.get("/")
def health_check():
    return {"status": "StayMate API is running"}


@app.get("/properties")
def get_properties():
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            cursor.execute("select listing from public.properties order by id")
            return [row[0] for row in cursor.fetchall()]


@app.post("/properties")
def add_property(property_data: dict):
    property_data = dict(property_data)
    property_id = str(property_data.get("id") or uuid4())
    property_data["id"] = property_id

    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                "insert into public.properties (id, listing) values (%s, %s) returning listing",
                (property_id, Jsonb(property_data)),
            )
            return cursor.fetchone()[0]


@app.patch("/properties/{property_id}")
def edit_property(property_id: str, changes: dict):
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                "select listing from public.properties where id = %s",
                (property_id,),
            )
            row = cursor.fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="Property not found")

            updated_listing = {
                **row[0],
                **{key: value for key, value in changes.items() if key != "id"},
            }
            cursor.execute(
                "update public.properties set listing = %s where id = %s returning listing",
                (Jsonb(updated_listing), property_id),
            )
            return cursor.fetchone()[0]


@app.delete("/properties/{property_id}", status_code=204)
def remove_property(property_id: str):
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                "delete from public.properties where id = %s returning id",
                (property_id,),
            )
            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="Property not found")

    return Response(status_code=204)

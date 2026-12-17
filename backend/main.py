import hashlib
import hmac
import os
import re
import secrets
from datetime import datetime, timezone
from pathlib import Path

import psycopg
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from psycopg.types.json import Jsonb

load_dotenv(Path(__file__).with_name(".env"))
DATABASE_URL = os.getenv("DATABASE_URL")
PASSWORD_ITERATIONS = 150_000
ACCOUNT_ROLES = {"student", "owner"}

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
        raise RuntimeError("DATABASE_URL is missing from the environment")
    return psycopg.connect(DATABASE_URL)


def normalize_identifier(identifier):
    trimmed = identifier.strip()
    if "@" in trimmed:
        return trimmed.lower()
    digits = re.sub(r"\D", "", trimmed)
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    return digits


def validate_identity(body):
    if not isinstance(body, dict) or body.get("role") not in ACCOUNT_ROLES:
        raise HTTPException(status_code=400, detail="Choose a valid account type.")
    identifier = body.get("identifier")
    if not isinstance(identifier, str) or not identifier.strip():
        raise HTTPException(status_code=400, detail="Email or phone number is required.")
    normalized = normalize_identifier(identifier)
    if not normalized:
        raise HTTPException(status_code=400, detail="Enter a valid email or phone number.")
    return normalized


def validate_profile(profile):
    if not isinstance(profile, dict) or not isinstance(profile.get("name"), str) or not profile["name"].strip():
        raise HTTPException(status_code=400, detail="A valid account profile is required.")


def is_complete_student_profile(profile):
    required = ["name", "age", "gender", "college", "course", "location", "food", "lifestyle", "cleanliness", "budget"]
    has_required_fields = all(str(profile.get(field, "")).strip() for field in required)
    has_contact = str(profile.get("email") or profile.get("phone") or "").strip()
    return has_required_fields and bool(has_contact)


def password_hash(password, salt_hex):
    return hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        bytes.fromhex(salt_hex),
        PASSWORD_ITERATIONS,
        dklen=32,
    ).hex()


def find_account(cursor, role, normalized_identifier):
    cursor.execute(
        "select public_id, salt, password_hash, profile from public.accounts where role = %s and normalized_identifier = %s",
        (role, normalized_identifier),
    )
    return cursor.fetchone()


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
    property_id = str(property_data.get("id") or secrets.token_hex(16))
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
            cursor.execute("select listing from public.properties where id = %s", (property_id,))
            row = cursor.fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="Property not found")
            updated = {**row[0], **{key: value for key, value in changes.items() if key != "id"}}
            cursor.execute(
                "update public.properties set listing = %s where id = %s returning listing",
                (Jsonb(updated), property_id),
            )
            return cursor.fetchone()[0]


@app.delete("/properties/{property_id}", status_code=204)
def remove_property(property_id: str):
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            cursor.execute("delete from public.properties where id = %s returning id", (property_id,))
            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="Property not found")
    return Response(status_code=204)


@app.post("/api/accounts/register")
def register_account(body: dict):
    normalized = validate_identity(body)
    password = body.get("password")
    if not isinstance(password, str) or len(password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")
    profile = body.get("profile")
    validate_profile(profile)
    salt = secrets.token_hex(16)
    public_id = secrets.token_hex(16)
    saved_hash = password_hash(password, salt)

    try:
        with connect_to_database() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """insert into public.accounts
                    (public_id, role, normalized_identifier, salt, password_hash, profile)
                    values (%s, %s, %s, %s, %s, %s) returning profile, public_id""",
                    (public_id, body["role"], normalized, salt, saved_hash, Jsonb(profile)),
                )
                row = cursor.fetchone()
    except psycopg.errors.UniqueViolation:
        raise HTTPException(status_code=409, detail="An account with this email or phone number already exists. Please log in.")
    return {"profile": row[0], "accountId": row[1]}


@app.post("/api/accounts/login")
def login_account(body: dict):
    normalized = validate_identity(body)
    password = body.get("password")
    if not isinstance(password, str) or not password:
        raise HTTPException(status_code=400, detail="Password is required.")
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            account = find_account(cursor, body["role"], normalized)
    if account is None:
        raise HTTPException(status_code=404, detail="No account found with these details. Create an account to continue.")
    public_id, salt, expected_hash, profile = account
    if not hmac.compare_digest(password_hash(password, salt), expected_hash):
        raise HTTPException(status_code=401, detail="Email/phone number or password is incorrect.")
    return {"profile": profile, "accountId": public_id}


@app.post("/api/accounts/migrate")
def migrate_account(body: dict):
    normalized = validate_identity(body)
    validate_profile(body.get("profile"))
    salt = body.get("salt")
    saved_hash = body.get("passwordHash")
    if (
        body.get("normalizedIdentifier") != normalized
        or not isinstance(salt, str)
        or not re.fullmatch(r"[\da-fA-F]{32}", salt)
        or not isinstance(saved_hash, str)
        or not re.fullmatch(r"[\da-fA-F]{64}", saved_hash)
    ):
        raise HTTPException(status_code=400, detail="Saved account credentials are invalid.")

    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            existing = find_account(cursor, body["role"], normalized)
            if existing:
                return {"profile": existing[3], "accountId": existing[0]}
            public_id = secrets.token_hex(16)
            cursor.execute(
                """insert into public.accounts
                (public_id, role, normalized_identifier, salt, password_hash, profile)
                values (%s, %s, %s, %s, %s, %s) returning profile, public_id""",
                (public_id, body["role"], normalized, salt, saved_hash, Jsonb(body["profile"])),
            )
            row = cursor.fetchone()
    return {"profile": row[0], "accountId": row[1]}


@app.patch("/api/accounts/profile")
def update_account_profile(body: dict):
    normalized = validate_identity(body)
    profile = body.get("profile")
    validate_profile(profile)
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """update public.accounts set profile = %s, updated_at = now()
                where role = %s and normalized_identifier = %s
                returning profile, public_id""",
                (Jsonb(profile), body["role"], normalized),
            )
            row = cursor.fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Account was not found.")
    return {"profile": row[0], "accountId": row[1]}


@app.get("/api/accounts/roommates")
def get_roommate_profiles():
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            cursor.execute("select public_id, profile from public.accounts where role = 'student'")
            rows = cursor.fetchall()
    profiles = []
    fields = ["name", "age", "gender", "college", "course", "location", "food", "lifestyle", "cleanliness", "budget"]
    for public_id, profile in rows:
        if is_complete_student_profile(profile):
            profiles.append({"id": public_id, **{field: profile.get(field, "") for field in fields}})
    return {"profiles": profiles}


@app.get("/api/accounts/contacts")
def get_messaging_contacts():
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            cursor.execute("select public_id, role, profile from public.accounts")
            rows = cursor.fetchall()
    contacts = []
    for public_id, role, profile in rows:
        if role == "owner" or is_complete_student_profile(profile):
            contacts.append({
                "id": public_id,
                "name": profile.get("businessName") or profile.get("name"),
                "role": role,
                "location": profile.get("location", "") if role == "student" else "",
            })
    return {"contacts": contacts}


@app.get("/api/accounts/owner")
def get_owner_profile(identifier: str):
    normalized = normalize_identifier(identifier)
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                "select public_id, profile from public.accounts where role = 'owner' and normalized_identifier = %s",
                (normalized,),
            )
            row = cursor.fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="This property's owner is not registered for messaging.")
    return {"profile": {"id": row[0], "name": row[1].get("businessName") or row[1].get("name"), "role": "owner"}}


@app.get("/api/accounts/id")
def get_account_id(role: str, identifier: str):
    if role not in ACCOUNT_ROLES:
        raise HTTPException(status_code=400, detail="A valid account identifier is required.")
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            account = find_account(cursor, role, normalize_identifier(identifier))
    if account is None:
        raise HTTPException(status_code=404, detail="Account was not found.")
    return {"accountId": account[0]}


@app.get("/api/accounts/student-profile")
def get_student_profile(identifier: str):
    fields = ["name", "age", "gender", "college", "course", "location", "food", "lifestyle", "cleanliness", "budget"]
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                "select profile from public.accounts where role = 'student' and normalized_identifier = %s",
                (normalize_identifier(identifier),),
            )
            row = cursor.fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Student account was not found.")
    return {"profile": {field: row[0].get(field, "") for field in fields}}


@app.get("/api/messages")
def get_messages(accountId: str):
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            cursor.execute("select 1 from public.accounts where public_id = %s", (accountId,))
            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="Account was not found.")
            cursor.execute(
                """select id, sender_id, recipient_id, text, sent_at from public.messages
                where sender_id = %s or recipient_id = %s order by sent_at""",
                (accountId, accountId),
            )
            messages = [
                {"id": row[0], "senderId": row[1], "recipientId": row[2], "text": row[3], "sentAt": row[4].isoformat()}
                for row in cursor.fetchall()
            ]
    return {"messages": messages}


@app.post("/api/messages")
def send_message(body: dict):
    sender_id = body.get("senderId")
    recipient_id = body.get("recipientId")
    message_text = body.get("text")
    if not isinstance(sender_id, str) or not isinstance(recipient_id, str):
        raise HTTPException(status_code=400, detail="A sender and recipient are required.")
    if not isinstance(message_text, str) or not message_text.strip() or len(message_text) > 2000:
        raise HTTPException(status_code=400, detail="Message must contain 1 to 2,000 characters.")
    if sender_id == recipient_id:
        raise HTTPException(status_code=400, detail="You cannot send a message to yourself.")
    message_id = secrets.token_hex(12)
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """insert into public.messages (id, sender_id, recipient_id, text)
                values (%s, %s, %s, %s) returning id, sender_id, recipient_id, text, sent_at""",
                (message_id, sender_id, recipient_id, message_text.strip()),
            )
            row = cursor.fetchone()
    return {"id": row[0], "senderId": row[1], "recipientId": row[2], "text": row[3], "sentAt": row[4].isoformat()}


def account_exists(cursor, role, identifier):
    cursor.execute(
        "select 1 from public.accounts where role = %s and normalized_identifier = %s",
        (role, normalize_identifier(identifier)),
    )
    return cursor.fetchone() is not None


def booking_record(booking):
    return (
        str(booking["id"]),
        normalize_identifier(str(booking["studentId"])),
        str(booking["propertyId"]),
        booking.get("status", "pending"),
        Jsonb(booking),
    )


@app.get("/api/bookings")
def list_bookings(studentId: str | None = None, ownerId: str | None = None):
    if studentId:
        normalized_student = normalize_identifier(studentId)
        with connect_to_database() as connection:
            with connection.cursor() as cursor:
                if not account_exists(cursor, "student", studentId):
                    raise HTTPException(status_code=404, detail="Student account was not found.")
                cursor.execute(
                    "select booking from public.bookings where student_id = %s order by created_at desc",
                    (normalized_student,),
                )
                return {"bookings": [row[0] for row in cursor.fetchall()]}

    if ownerId:
        normalized_owner = normalize_identifier(ownerId)
        with connect_to_database() as connection:
            with connection.cursor() as cursor:
                if not account_exists(cursor, "owner", ownerId):
                    raise HTTPException(status_code=404, detail="Owner account was not found.")
                cursor.execute(
                    """select b.booking from public.bookings b
                    join public.properties p on p.id = b.property_id
                    where lower(p.listing->>'ownerId') = %s
                       or regexp_replace(p.listing->>'ownerId', '\\D', '', 'g') = %s
                    order by b.created_at desc""",
                    (normalized_owner, normalized_owner),
                )
                return {"bookings": [row[0] for row in cursor.fetchall()]}

    raise HTTPException(status_code=400, detail="Provide a signed-in student or owner identifier.")


@app.post("/api/bookings/migrate")
def migrate_bookings(body: dict):
    student_id = body.get("studentId")
    bookings = body.get("bookings")
    if not isinstance(student_id, str) or not student_id.strip() or not isinstance(bookings, list):
        raise HTTPException(status_code=400, detail="Student id and a booking list are required.")

    imported = 0
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            if not account_exists(cursor, "student", student_id):
                raise HTTPException(status_code=404, detail="Student account was not found.")
            for booking in bookings:
                if (
                    not isinstance(booking, dict)
                    or not booking.get("id")
                    or not booking.get("propertyId")
                    or normalize_identifier(str(booking.get("studentId", ""))) != normalize_identifier(student_id)
                ):
                    continue
                values = booking_record(booking)
                cursor.execute(
                    """insert into public.bookings (id, student_id, property_id, status, booking)
                    values (%s, %s, %s, %s, %s) on conflict (id) do nothing""",
                    values,
                )
                imported += cursor.rowcount
    return {"imported": imported}


@app.post("/api/bookings")
def create_booking(body: dict):
    student_id = body.get("studentId")
    student_profile = body.get("studentProfile")
    property_data = body.get("property")
    if not isinstance(student_id, str) or not student_id.strip():
        raise HTTPException(status_code=400, detail="Sign in before requesting a booking.")
    if not isinstance(student_profile, dict) or not isinstance(property_data, dict) or not property_data.get("id"):
        raise HTTPException(status_code=400, detail="Student and property details are required.")

    normalized_student = normalize_identifier(student_id)
    property_id = str(property_data["id"])
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            if not account_exists(cursor, "student", student_id):
                raise HTTPException(status_code=404, detail="Student account was not found.")
            cursor.execute(
                "select booking from public.bookings where student_id = %s and property_id = %s and status = 'pending'",
                (normalized_student, property_id),
            )
            existing = cursor.fetchone()
            if existing:
                return {"booking": existing[0], "alreadyRequested": True}

            booking = {
                "id": secrets.token_hex(12),
                "propertyId": property_id,
                "name": property_data.get("name") or "Property",
                "location": property_data.get("location") or "",
                "image": property_data.get("image") or "",
                "price": float(property_data.get("price") or 0),
                "type": property_data.get("type") or "",
                "room": property_data.get("room") or "",
                "studentId": normalized_student,
                "studentName": student_profile.get("name") or "Student",
                "studentProfile": {
                    field: student_profile.get(field, "")
                    for field in ["name", "age", "gender", "college", "course", "location", "food", "lifestyle", "cleanliness", "budget"]
                },
                "requestedAt": datetime.now(timezone.utc).isoformat(),
                "status": "pending",
            }
            cursor.execute(
                """insert into public.bookings (id, student_id, property_id, status, booking)
                values (%s, %s, %s, %s, %s) returning booking""",
                booking_record(booking),
            )
            return {"booking": cursor.fetchone()[0], "alreadyRequested": False}


@app.patch("/api/bookings/{booking_id}")
def update_booking(booking_id: str, body: dict):
    status = body.get("status")
    owner_id = body.get("ownerId")
    if status not in {"pending", "accepted", "declined"}:
        raise HTTPException(status_code=400, detail="Choose a valid booking status.")
    if not isinstance(owner_id, str) or not owner_id.strip():
        raise HTTPException(status_code=400, detail="Owner id is required.")

    normalized_owner = normalize_identifier(owner_id)
    with connect_to_database() as connection:
        with connection.cursor() as cursor:
            if not account_exists(cursor, "owner", owner_id):
                raise HTTPException(status_code=404, detail="Owner account was not found.")
            cursor.execute(
                """select b.booking, p.listing from public.bookings b
                join public.properties p on p.id = b.property_id where b.id = %s""",
                (booking_id,),
            )
            row = cursor.fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="Booking request was not found.")
            property_owner = normalize_identifier(str(row[1].get("ownerId", "")))
            if property_owner != normalized_owner:
                raise HTTPException(status_code=403, detail="This booking belongs to another owner's property.")

            booking = {**row[0], "status": status, "statusUpdatedAt": datetime.now(timezone.utc).isoformat()}
            cursor.execute(
                """update public.bookings set status = %s, booking = %s, status_updated_at = now()
                where id = %s returning booking""",
                (status, Jsonb(booking), booking_id),
            )
            return cursor.fetchone()[0]

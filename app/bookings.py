from datetime import date, time
from uuid import UUID

import segno
from fastapi import APIRouter, Depends, HTTPException, Request
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, ConfigDict, Field

from .auth import coordinator, current_user
from .catalog import details, future, get_room, timetable
from .db import connection

router = APIRouter(prefix="/bookings", tags=["Бронирования"])


class Booking(BaseModel):
    model_config = ConfigDict(extra="forbid")
    room_id: int = Field(gt=0)
    day: date
    starts_at: time
    participants: int = Field(strict=True, ge=3, le=2147483647)


@router.post("", status_code=201)
def book(data: Booking, user=Depends(current_user), db=Depends(connection)):
    room = get_room(db, data.room_id, lock=True)
    limits = details(room)
    if data.participants < limits["min_participants"] or (
        limits["max_participants"] is not None and data.participants > limits["max_participants"]
    ):
        raise HTTPException(422, "Число участников не подходит для этого помещения")
    if data.starts_at not in dict(timetable(data.day)) or not future(data.day, data.starts_at):
        raise HTTPException(422, "Выберите будущий слот из расписания")
    try:
        return db.execute("""INSERT INTO bookings (user_id, room_id, day, starts_at, participants)
                             VALUES (%s,%s,%s,%s,%s) RETURNING *""",
                          (user["id"], data.room_id, data.day, data.starts_at, data.participants)).fetchone()
    except UniqueViolation:
        raise HTTPException(409, "Этот слот уже занят")


@router.get("/me")
def personal(user=Depends(current_user), db=Depends(connection)):
    return db.execute("""SELECT b.*, r.name AS room_name FROM bookings b JOIN rooms r ON r.id=b.room_id
                         WHERE user_id=%s ORDER BY day DESC, starts_at DESC, b.id DESC""", (user["id"],)).fetchall()


@router.post("/{booking_id}/cancel")
def cancel(booking_id: int, user=Depends(current_user), db=Depends(connection)):
    booking = db.execute("UPDATE bookings SET cancelled=true WHERE id=%s AND user_id=%s RETURNING *",
                         (booking_id, user["id"])).fetchone()
    if not booking:
        raise HTTPException(404, "Бронирование не найдено")
    return booking


def ticket(db, code):
    row = db.execute("""SELECT b.id, b.day, b.starts_at, b.participants, b.cancelled, b.checked_in_at,
                               r.name AS room_name, u.username,
                               b.day = (now() AT TIME ZONE 'Asia/Almaty')::date AS today
                        FROM bookings b JOIN rooms r ON r.id=b.room_id JOIN users u ON u.id=b.user_id
                        WHERE b.code=%s""", (code,)).fetchone()
    if not row:
        raise HTTPException(404, "Бронирование не найдено")
    return row


@router.get("/check-in/{code}", dependencies=[Depends(coordinator)])
def read_ticket(code: UUID, db=Depends(connection)):
    return ticket(db, code)


@router.post("/check-in/{code}", dependencies=[Depends(coordinator)])
def check_in(code: UUID, db=Depends(connection)):
    row = ticket(db, code)
    if row["cancelled"]:
        raise HTTPException(409, "Бронь отменена")
    if row["checked_in_at"]:
        raise HTTPException(409, "Бронь уже подтверждена")
    if not row["today"]:
        raise HTTPException(422, "Подтвердить можно только в день брони")
    if not db.execute("UPDATE bookings SET checked_in_at=now() WHERE code=%s AND checked_in_at IS NULL RETURNING id",
                      (code,)).fetchone():
        raise HTTPException(409, "Бронь уже подтверждена")
    return ticket(db, code)


@router.get("/{booking_id}/qr")
def qr(booking_id: int, request: Request, user=Depends(current_user), db=Depends(connection)):
    row = db.execute("SELECT code FROM bookings WHERE id=%s AND user_id=%s AND NOT cancelled",
                     (booking_id, user["id"])).fetchone()
    if not row:
        raise HTTPException(404, "Бронирование не найдено")
    url = f"{request.base_url}?checkin={row['code']}"
    return {"url": url, "svg": segno.make(url, error="m").svg_inline(scale=6, border=2)}

from datetime import date, datetime, time
from typing import Literal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field

from .auth import coordinator
from .db import connection

router = APIRouter(prefix="/rooms", tags=["Помещения"])
LOCAL = ZoneInfo("Asia/Almaty")
TYPES = {
    "conference": dict(min_participants=7, max_participants=20,
                       description="Конференции и публичные лекции с синхронным переводом. Встречи библиотеки имеют приоритет."),
    "group": dict(min_participants=3, max_participants=6,
                  description="Комната для групповой работы над научными проектами."),
}


class Room(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    name: str = Field(min_length=1, max_length=120)
    kind: Literal["conference", "group"]
    floor: Literal[1, 2] = 1


def details(row):
    if row["floor"] == 2 and row["kind"] == "conference":
        return {**row, **TYPES["conference"], "min_participants": 20, "max_participants": None}
    return {**row, **TYPES[row["kind"]]}


def get_room(db, room_id, lock=False):
    sql = "SELECT id, name, kind, floor, map_position FROM rooms WHERE id=%s AND NOT archived"
    row = db.execute(sql + (" FOR UPDATE" if lock else ""), (room_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Помещение не найдено")
    return row


def timetable(day: date):
    start, end = (540, 810) if day.weekday() == 6 else (510, 1050 if day.weekday() == 5 else 1230)
    for minute in range(start, end, 60):
        finish = min(minute + 60, end)
        yield time(*divmod(minute, 60)), time(*divmod(finish, 60))


def future(day, start):
    return datetime.combine(day, start, LOCAL) > datetime.now(LOCAL)


@router.get("")
def catalogue(db=Depends(connection)):
    return [details(row) for row in db.execute("SELECT id, name, kind, floor, map_position FROM rooms WHERE NOT archived ORDER BY id")]


@router.get("/{room_id}")
def read_room(room_id: int, db=Depends(connection)):
    return details(get_room(db, room_id))


@router.get("/{room_id}/slots")
def slots(room_id: int, day: date, db=Depends(connection)):
    get_room(db, room_id)
    taken = {r["starts_at"] for r in db.execute(
        "SELECT starts_at FROM bookings WHERE room_id=%s AND day=%s AND NOT cancelled", (room_id, day))}
    return [dict(starts_at=start, ends_at=end, available=future(day, start) and start not in taken)
            for start, end in timetable(day)]


@router.post("", status_code=201, dependencies=[Depends(coordinator)])
def create_room(data: Room, db=Depends(connection)):
    return details(db.execute("INSERT INTO rooms (name, kind, floor) VALUES (%s,%s,%s) RETURNING id, name, kind, floor",
                              (data.name, data.kind, data.floor)).fetchone())


def check_upcoming(db, room_id):
    if db.execute("""SELECT 1 FROM bookings WHERE room_id=%s AND NOT cancelled
                     AND day + (CASE WHEN extract(isodow FROM day)=7 AND starts_at=time '13:00'
                                      THEN time '13:30' ELSE starts_at + interval '1 hour' END)
                         > (now() AT TIME ZONE 'Asia/Almaty') LIMIT 1""",
                  (room_id,)).fetchone():
        raise HTTPException(409, "У помещения есть действующая бронь")


@router.put("/{room_id}", dependencies=[Depends(coordinator)])
def update_room(room_id: int, data: Room, db=Depends(connection)):
    old = get_room(db, room_id, lock=True)
    if old["kind"] != data.kind or old["floor"] != data.floor:
        check_upcoming(db, room_id)
    return details(db.execute("UPDATE rooms SET name=%s, kind=%s, floor=%s WHERE id=%s RETURNING id, name, kind, floor",
                              (data.name, data.kind, data.floor, room_id)).fetchone())


@router.delete("/{room_id}", status_code=204, dependencies=[Depends(coordinator)])
def delete_room(room_id: int, db=Depends(connection)):
    get_room(db, room_id, lock=True)
    check_upcoming(db, room_id)
    db.execute("UPDATE rooms SET archived=true WHERE id=%s", (room_id,))
    return Response(status_code=204)

# SDU Library Booking

**English** · [Русский](README.ru.md)

A booking service for study rooms at the SDU library. A student picks a room on the floor plan, sees the available times and books one fixed time slot. A coordinator maintains the catalogue. When two people choose the same room at the same time, only one of them receives a confirmation.

**For a demo**, open the [site](http://127.0.0.1:8000/) and [Swagger UI](http://127.0.0.1:8000/docs) in adjacent tabs. To prepare the talk, start with the [15-minute plan](#defense). To run the project on a new computer, go to the [Docker Compose instructions](#run).

## Contents

- [Domain and access rights](#domain)
- [Architecture and repository structure](#architecture)
- [Data storage and schema startup](#storage)
- [Registration, passwords and JWT](#identity)
- [The booking flow and concurrent requests](#workflow)
- [Map, catalogue and browser state](#frontend)
- [HTTP API reference](#api)
- [Running, configuration and troubleshooting](#run)
- [Automated tests](#tests)
- [15-minute defence and examiners' questions](#defense)

<a id="domain"></a>

## 1. What can be booked, and by whom

The project implements topic No. 4, **Study Room Booking**. The unit of booking is one physical room, one calendar date and one start time. The two adjacent group rooms have the same capacity but different identifiers, so they can be occupied at the same time.

| Floor | Label on the plan | Room | Participants |
|---|---|---|---|
| 1 | G1 | Group study room 1 | 3–6 |
| 1 | G2 | Group study room 2 | 3–6 |
| 1 | C1 | Conference hall for meetings and lectures | 7–20 |
| 2 | C2 | Large conference hall | 20 or more |

The labels above are those of the English interface. The Russian interface shows Г1, Г2, К1 and К2; the Kazakh one shows Т1, Т2, К1 and К2.

The assignment gave no upper capacity for C2, so the API returns `max_participants: null`. The number of participants must still fit a PostgreSQL integer column. The reading room is marked on the plan as a common area. Only the four designated rooms can be booked.

| Action | Guest | Reader | Coordinator |
|---|---|---|---|
| View the catalogue, plan and schedule | Yes | Yes | Yes |
| Create a booking and view own history | Sign-in required | Yes | Yes |
| Cancel own booking | Sign-in required | Yes | Yes |
| Cancel another user's booking | No | No | No |
| Create, edit or archive a room | No | No | Yes |

The database administrator assigns the role after registration. Public registration always creates a reader. The catalogue's note about library meetings having priority is informational: the project does not automatically displace a confirmed booking.

<a id="architecture"></a>

## 2. Application architecture

The browser talks to a single address. FastAPI serves HTML at `/` and handles JSON requests at `/rooms`, `/auth` and `/bookings`. Uvicorn accepts HTTP connections and runs FastAPI as an ASGI application. Only the server connects to PostgreSQL.

```mermaid
flowchart LR
    U["Student's or coordinator's browser"] -->|GET /| S["FastAPI · static files"]
    S -->|HTML, CSS, JavaScript| U
    U -->|fetch · JSON and Bearer JWT| A["FastAPI · three routers"]
    A -->|parameterised SQL via psycopg| P[("PostgreSQL")]
    P -->|rows and constraints| A
    A -->|JSON and HTTP status| U
```

**Division of responsibility.** The client knows the selected floor, displays the map and suggests the allowed group size. FastAPI makes the final decision on permissions, time and capacity. PostgreSQL keeps the result between restarts and guarantees that an active slot is unique. The same checks therefore apply whether a request comes from the map or from Swagger.

### What is in the repository

| File | What it is responsible for | What to open during the defence |
|---|---|---|
| [app/main.py](app/main.py) | Creates the application, defines its lifecycle, connects CORS, the routers and static files | `lifespan`, `include_router`, `app.mount` |
| [app/db.py](app/db.py) | Opens a psycopg connection, configures dictionary rows, runs the schema | `initialize` and the `connection` dependency |
| [app/schema.sql](app/schema.sql) | Defines tables, foreign keys, indexes, initial rooms and schema updates | The `one_active_booking` index |
| [app/auth.py](app/auth.py) | Validates the email, hashes passwords, issues JWTs, determines the user and role | `Credentials`, `current_user`, `coordinator` |
| [app/catalog.py](app/catalog.py) | Returns the catalogue and slots, calculates capacity, implements room management | `details`, `timetable`, `check_upcoming` |
| [app/bookings.py](app/bookings.py) | Creates a booking, returns the personal history and cancels the owner's booking | `book`, `personal`, `cancel` |
| [app/static/index.html](app/static/index.html) | Contains the header, the plan and catalogue sections, and containers for the cards and dialog | The `plans` block, the `dialog` element |
| [app/static/app.js](app/static/app.js) | Calls the API, builds cards and plans, controls forms and sign-in | `api`, `drawPlan`, `booking`, `render` |
| [app/static/style.css](app/static/style.css) | Styles the site, positions areas on the plan, adapts the interface to narrow screens | Area classes, focus and reduced-motion rules |
| [app/static/](app/static/) | Stores the PNG logo and room photos, available without external hosting | The same logo file is used in the header and the form |
| [tests/test_api.py](tests/test_api.py) | Tests the application's routes against a real PostgreSQL | Simultaneous requests in `test_booking_lifecycle` |
| [Dockerfile](Dockerfile), [compose.yaml](compose.yaml) | Describe the Python image, the working services and a separate test environment | The `booking-data` volume, the `test` profile |
| [requirements.txt](requirements.txt), [requirements-test.txt](requirements-test.txt) | Pin the versions of the main and test dependencies | FastAPI, Uvicorn, psycopg, PyJWT, Argon2, pytest and HTTPX |

`app/__init__.py` marks the Python package. The command `uvicorn app.main:app` imports the `main` module from it and takes the `app` object. API routes are registered before static files are mounted at the root, so that a request to `/rooms` reaches the catalogue handler.

### What happens at startup

1. FastAPI enters the `lifespan` handler. It checks the length of the JWT secret and opens a database connection.
2. `initialize()` requests the transaction-level lock `pg_advisory_xact_lock(314004)`. If two instances start simultaneously, they apply the schema one after the other.
3. The server executes [schema.sql](app/schema.sql). Initial tables and indexes are created if needed. The names of completed updates are stored in `schema_updates`.
4. Once the transaction is committed, the server is ready to handle requests. At run time, the `connection()` dependency uses `yield` to pass a connection to the handler. The psycopg context commits a successful transaction, rolls it back on an exception, and closes the connection.

Plain SQL is convenient to walk through during the defence. The queries show the foreign keys, ownership conditions and lock boundaries. Values are passed through `%s` parameters, separately from the SQL text.

<a id="storage"></a>

## 3. Data and relationships

```mermaid
erDiagram
    users ||--o{ bookings : creates
    rooms ||--o{ bookings : receives
    users {
        bigint id PK
        text username UK
        text password_hash
        boolean coordinator
    }
    rooms {
        bigint id PK
        text name
        text kind
        integer floor
        text map_position UK
        boolean archived
    }
    bookings {
        bigint id PK
        bigint user_id FK
        bigint room_id FK
        date day
        time starts_at
        integer participants
        boolean cancelled
    }
```

- **users.** The `username` column stores the SDU email address in lower case. The unique constraint also covers simultaneous registration of the same address. The `coordinator` role defaults to `false`.
- **rooms.** The `kind` column accepts `group` or `conference`; the floor is 1 or 2. `map_position` links a physical room to an area on the plan. The name can change and the link will remain. Rooms added through CRUD appear in the catalogue. A new area on the plan requires a position and geometry to be defined.
- **bookings.** Foreign keys point to the user and the room. The date and local start time are stored separately. The end of the slot is determined by the schedule. The capacity limits of a specific room are checked in the API, while the database requires at least three participants.
- **schema_updates.** A service table that stores the names of updates already applied. The `four_rooms` update expanded the catalogue and removed the former maximum of 20 participants. The `floor_plans` update assigned map positions to the four rooms.

**Record lifecycle.** On cancellation, the server sets `bookings.cancelled = true`. When a room is deleted, `rooms.archived = true` is set. An archived room disappears from the catalogue, but personal history can still find it by foreign key. History takes the name from a join with `rooms`, so after a rename it shows the room's current name.

**Two application indexes.** `personal_bookings` on `(user_id, day)` helps select a user's history. `one_active_booking` on `(room_id, day, starts_at)` defines which combinations may exist only once. Its condition is explained in the booking section.

<a id="identity"></a>

## 4. Registration, sign-in and authorisation

1. The form sends the `username` and `password` fields. A Pydantic model validates the request structure, forbids extra fields and accepts passwords of 8–128 characters. Sending a `coordinator` field during registration results in 422.
2. The server checks the whole address with a regular expression and converts it to lower case. For example, `student.name@sdu.edu.kz` is accepted. Addresses with a subdomain, a double `@` or a suffix after `.kz` are rejected. Only the format is checked: the current implementation does not send an email or confirm ownership of the mailbox.
3. During registration, Argon2id computes a salted hash. The hash string is stored in the table. Successful registration returns the public account fields. Obtaining a token requires signing in, which the interface does automatically after registration.
4. On sign-in, the server looks up the normalised address and verifies the password with Argon2. For an unknown address, it performs the check against a dummy hash. A wrong password and an unknown user produce the same 401 response.
5. On success, the server signs a JWT with the HS256 algorithm. `sub` holds the user ID as a string and `exp` holds the expiry time, one hour later. The client receives `access_token`, `token_type` and `expires_in`. The signature protects the contents from modification. The token payload can be read, so the password is never placed in it.
6. The browser stores the token in `sessionStorage` and sends it in the `Authorization: Bearer <token>` header. Refreshing the page keeps the tab's session. Signing out deletes the local copy. There is no separate server-side list of revoked tokens.
7. For a protected request, `current_user` checks the signature, algorithm, expiry, required fields and the existence in the database of a user with a valid email address. The `coordinator` dependency additionally checks the current role in the database. A role change takes effect on the next request.

**A useful distinction for the defence.** Sign-in answers the question "who sent the request?". The role check answers "may they edit the catalogue?". The ownership condition in the cancellation query answers a third question: "does this particular record belong to this person?".

<a id="workflow"></a>

## 5. From choosing a time to a PostgreSQL record

### Schedule

| Day in Almaty time | Library hours | Number of slots | Last slot |
|---|---|---:|---|
| Monday to Friday | 08:30–20:30 | 12 | 19:30–20:30 |
| Saturday | 08:30–17:30 | 9 | 16:30–17:30 |
| Sunday | 09:00–13:30 | 5 | 13:00–13:30 |

The `timetable(day)` function calculates the intervals for the selected date. This makes it possible to open the schedule of a future day without creating database records in advance. For each start time, the server checks the local time in `Asia/Almaty` and looks for an active booking. The interface offers only intervals with `available: true`. The list reflects the state at the moment of reading; someone else may take the slot before confirmation.

### Example of a single booking

A student chooses G2 for four participants on a future weekday. The map passes the room object from the catalogue to the form. Two separate actions follow.

```mermaid
sequenceDiagram
    actor Reader as Reader
    participant UI as Browser
    participant API as FastAPI
    participant DB as PostgreSQL
    Reader->>UI: Chooses G2 and a date
    UI->>API: GET /rooms/{room_id}/slots?day=...
    API->>DB: Read the room's active bookings for the date
    API-->>UI: Intervals with available
    Reader->>UI: Confirms the time and 4 participants
    UI->>API: POST /bookings + Bearer JWT
    API->>DB: Check the user and lock the room
    API->>API: Check capacity, date and time
    API->>DB: INSERT INTO bookings
    alt The slot is free
        API-->>UI: 201 and the booking record
        UI->>API: GET /bookings/me
    else The time is already booked
        API-->>UI: 409 and a conflict message
    end
```

The client sends `room_id`, `day`, `starts_at` and `participants`. The server itself takes `user_id` from the verified token. Even by calling the API directly, a user cannot create a record on someone else's behalf. The server checks the time again against the fixed schedule and the current time.

### Why two requests cannot create two bookings

```sql
CREATE UNIQUE INDEX IF NOT EXISTS one_active_booking
    ON bookings (room_id, day, starts_at) WHERE NOT cancelled;
```

Suppose two students see the same free interval at the same time. Each request takes a lock on the room row with `SELECT ... FOR UPDATE`. One of them proceeds first and inserts a record. Once the lock is released, the second tries to insert the same active combination. PostgreSQL raises `UniqueViolation`, and the handler turns the exception into HTTP 409. The room lock also coordinates booking creation with archiving and with changes of type or floor. It applies to the whole room, even when different slots of the same room are chosen.

The `WHERE NOT cancelled` condition is essential. After cancellation, the original record still exists for the history but leaves the unique index. The next booking for the same time receives a new ID. Different dates or rooms have different keys and can be occupied independently.

### Cancellation and catalogue changes

Cancellation uses a single statement, `UPDATE ... WHERE id=%s AND user_id=%s RETURNING *`. If the record belongs to another user or does not exist, 404 is returned. Cancelling one's own record again leaves the flag set. The method does not check the start time, so in the current version an owner can also mark a past booking as cancelled.

When a room is archived or its type or floor changes, `check_upcoming` looks for non-cancelled bookings whose period of use has not yet ended. The check takes the short Sunday interval into account. A conflict results in 409. Renaming is allowed while a booking exists.

<a id="frontend"></a>

## 6. How the front end works

Russian, Kazakh or English can be selected in the site header. The choice is stored in the browser's `localStorage` under the `sdu-language` key. Labels, messages and standard room names are collected in [i18n.js](app/static/i18n.js). Names entered by a coordinator are kept as written.

The site is written in HTML, CSS and JavaScript. It runs together with FastAPI without a Node.js build. The function names below match those in [app.js](app/static/app.js).

| Part | Data it uses | How to see the result |
|---|---|---|
| `api()` | Path, HTTP method, body and the current tab's token | JSON requests are visible in DevTools → Network. On an error, the interface shows a message |
| `render()` | Active page, user, floor filter, catalogue or personal history response | Cards are redrawn when the filter changes. The `revision` counter discards a late response to a previous request |
| `drawPlan()` | Selected floor, `map_position` and room objects from the API | G1, G2, C1 and C2 open the corresponding rooms. Each area has a text name and a duplicate button next to the plan |
| `booking()` | Selected room, date, number of participants, available intervals | Changing the date loads this room's schedule. If no time is available, the form says so |
| `auth()` | Email, password, selected mode and the action after sign-in | When signing in from the map, the form remembers which booking form to open after authorisation |
| `manage()` | Name, type and floor | The coordinator sees creation, editing and deletion. The server checks the role separately for each action |
| `bookingCard()` | A row from `/bookings/me` and the cancellation flag | Shows the date, time, room, group size and status. Cancellation requires confirmation |

**Map positions.** G1 corresponds to `small1`, G2 to `small2`, C1 to `hall1` and C2 to `hall2`. CSS positions define the geometry, while the PostgreSQL field determines the room object and its ID. Clicking the plan and pressing the button on a card call the same function, `booking(room)`. The floor switch on the plan and the catalogue filter work independently.

**Interface states.** A status is shown while loading, an explanation when the history is empty, and an error message on an API conflict. Forms have labels, the dialog has a heading for screen readers, and interactive areas have keyboard focus. Messages are marked with `role="status"`. Animation respects the `prefers-reduced-motion` setting. These features are easy to demonstrate with the Tab and Enter keys.

<a id="api"></a>

## 7. HTTP API reference

All paths are relative to the site root. Requests with a body use JSON. Reader and coordinator operations require the `Authorization: Bearer <access_token>` header. In Swagger UI, click **Authorize** and paste the token itself.

| Method and path | Access | Request data | Successful response |
|---|---|---|---|
| `POST /auth/register` | Guest | `username`, `password` | 201, ID, address and role |
| `POST /auth/login` | Guest | The same fields | 200, JWT and its lifetime |
| `GET /auth/me` | Reader | Token | 200, current user |
| `GET /rooms` | Everyone | — | 200, array of catalogue rooms with capacity |
| `GET /rooms/{room_id}` | Everyone | ID in the path | 200, room details |
| `GET /rooms/{room_id}/slots` | Everyone | Required parameter `day=YYYY-MM-DD` | 200, array of intervals |
| `POST /rooms` | Coordinator | `name`, `kind`, `floor` | 201, created room |
| `PUT /rooms/{room_id}` | Coordinator | New values of the room fields | 200, updated room |
| `DELETE /rooms/{room_id}` | Coordinator | ID in the path | 204, empty body |
| `POST /bookings` | Reader | Room, date, time and number of participants | 201, confirmed booking |
| `GET /bookings/me` | Reader | Token | 200, own history with room names |
| `POST /bookings/{booking_id}/cancel` | Owner | ID in the path, token | 200, own record with `cancelled: true` |

In the example below, replace the date with a future weekday in Almaty, and take the ID from `GET /rooms` and the time from the `/slots` response. For the first-floor conference hall, the body of `POST /bookings` looks like this:

```json
{
  "room_id": 1,
  "day": "2030-05-06",
  "starts_at": "09:30:00",
  "participants": 8
}
```

| Code | When it occurs | How to demonstrate it |
|---|---|---|
| 401 | A valid token is required or the password is wrong | Open the personal history without authorisation |
| 403 | The user is signed in but lacks coordinator rights | Send a room creation request in Swagger as a reader |
| 404 | The room does not exist or is hidden, or the booking is not available to this owner | Request cancellation of someone else's booking |
| 409 | Conflict with the stored state | Repeat a request for a slot that is already taken |
| 422 | Invalid fields or a violated business rule | Specify two participants for a group room or a time outside the schedule |

<a id="run"></a>

## 8. Running and configuration

### Quick start on a Mac without Docker

Python 3.11 or newer and PostgreSQL must be installed (for example, with Homebrew). From the project root, run:

```sh
./start.sh
```

On the first run, the script installs the dependencies into `.venv` and creates a local database and a JWT secret in `.local`. Then open the [home page](http://127.0.0.1:8000/). Press Ctrl+C to stop; the data is kept.

### A new computer with Docker Compose

You need Docker with Compose, and Python 3 to generate the secrets once. Run the commands from the project root. If an `.env` file already exists, use its values. The `x` open mode protects the file from being overwritten.

```sh
python3 -c 'import secrets; open(".env", "x").write("JWT_SECRET=" + secrets.token_hex(32) + "\nPOSTGRES_PASSWORD=" + secrets.token_hex(24) + "\n")'
docker compose up --build -d
docker compose ps
```

The `db` container runs PostgreSQL 17 and creates the working database `booking`. The `pg_isready` check determines when the service is ready, after which `api` starts. Inside the container, Uvicorn listens on port 8000. Compose publishes it on the computer's local address. Open the [home page](http://127.0.0.1:8000/) or the [OpenAPI schema in JSON](http://127.0.0.1:8000/openapi.json).

Working data is kept in the named volume `booking-data`. A normal stop with `docker compose down` preserves the volume. To demonstrate a restart, use `docker compose restart api`. To check the latest messages, run `docker compose logs --tail=50 api db`.

| Variable | Where it is needed | Purpose |
|---|---|---|
| `JWT_SECRET` | Working API | Signing secret of at least 32 bytes. When the secret is replaced, previously issued JWTs no longer pass verification |
| `POSTGRES_PASSWORD` | Compose | Password of the PostgreSQL role. Compose builds the connection string from it. The generator above creates a password without characters that need URL encoding |
| `DATABASE_URL` | API | psycopg connection string for the working database. In Compose, the server address inside the network is `db` |
| `TEST_DATABASE_URL` | pytest | A separate database whose name ends in `_test`. In the test profile, the server address is `test-db` |
| `CORS_ORIGINS` | API, optional | Comma-separated list of origins without spaces. `http://localhost:5173` is allowed by default. The main front end shares an origin with the API |

### Restarting on the project computer

The prepared computer has a Python environment in `.venv`, an `.env` file and a local PostgreSQL cluster in `.local/postgres`. These are specific to that machine. If the site already responds, there is no need to start a second server. After the computer has been shut down, run:

```sh
pg_ctl -D .local/postgres status || pg_ctl -D .local/postgres -l "$PWD/.local/postgres.log" -o "-k '$PWD/.local/socket' -h '' -p 54765" start
set -a
source .env
set +a
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
```

For a manual installation without Docker, use Python 3.14 and PostgreSQL 17. Create the `booking` and `booking_test` databases, accessible to your role. Set the connection strings and the secret in the environment. Local Uvicorn reads the process variables, so after changing `.env`, load the file in the terminal before starting.

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements-test.txt
.venv/bin/python -m pytest -q
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### How to set up a coordinator

Register a separate demo account through the site. In the following command, specify the address of that account in lower case. When running with Compose:

```sh
docker compose exec db psql -U booking -d booking -c "UPDATE users SET coordinator=true WHERE username='reader@sdu.edu.kz';"
```

On the prepared computer with the environment loaded, use `psql "$DATABASE_URL"` instead of `docker compose exec db psql -U booking -d booking`. The result `UPDATE 1` means that the role was assigned to one user. Refresh the page so that the client fetches the profile again and shows the management controls.

### If the demo stops working

| Symptom | What to check |
|---|---|
| The server reports that port 8000 is in use | Open the home page. Local Uvicorn may already be running. Docker and the local process need a free port |
| The API does not start because of the secret or the database | Check that the variables are set in the current process and that PostgreSQL is ready. In Compose, look at the state of `db` and the `api` log |
| No time is available on the selected date | Check the date and the library hours in Almaty time. For the defence, choose the next weekday |
| Swagger returns 401 | Sign in, copy the new `access_token` and apply it in **Authorize**. Registration in Swagger does not itself issue a token |
| Repeated registration returns 409 | Sign in to the existing account, or use another test SDU address to demonstrate registration |
| Tests stop at the database name check | Check that `TEST_DATABASE_URL` really points to a separate test database with the `_test` suffix |

<a id="tests"></a>

## 9. What the 17 test cases check

```sh
# Docker Compose with a configured .env
docker compose --profile test run --build --rm tests

# Or the local environment after loading TEST_DATABASE_URL
.venv/bin/python -m pytest -q
```

The `client` fixture first connects to the test database and checks its actual name. It then temporarily substitutes this database into `DATABASE_URL`, generates a separate JWT secret and starts the application through `TestClient`. The test goes through FastAPI and real SQL, including locks and partial indexes. Compose gives the test PostgreSQL a separate container with its data in `tmpfs`.

| Group | Cases | What is checked |
|---|---:|---|
| `test_auth` | 1 | Token requirement, invalid JWT, ban on sending a role, duplicate address, wrong password |
| `test_booking_lifecycle` | 2 | A group room and a conference hall. Ban on editing by a reader, invalid parameters, a race for a slot, cancellation by the owner and rebooking |
| `test_hours` | 3 | The number of intervals and closing time for a weekday, Saturday and Sunday |
| `test_restart_preserves_account_and_room` | 1 | Running the application lifecycle again with the same database and secret preserves access to the account and room |
| `test_frontend_and_floors` | 1 | HTML and JS are served, and rooms exist on both floors. For the large hall, 19 people are rejected and 25 accepted |
| `test_restricted_email_domain` | 8 | Eight invalid addresses are checked in turn on registration and sign-in |
| `test_email_case` | 1 | An address with capital letters in the domain is normalised and works for sign-in |
| **Total** | **17** | pytest counts parameterised variants separately |

**How to show the race in 30 seconds.** Open `test_booking_lifecycle` and find `Barrier(2)`. Two threads wait for each other and send requests from different users. The check compares the sorted codes with `[201, 409]`, so the test does not care which thread won. It then checks who owns the booking, that the slot is released, and that a new booking succeeds.

**Limits of coverage.** `TestClient` does not execute browser JavaScript. Show floor switching, the sign-in form, keyboard navigation and date selection directly on the site. The restart check in pytest reopens the application with the same database. Persistence of the volume across a container restart can be demonstrated separately with the command from the running section.

<a id="defense"></a>

## 10. Defending the project in 15 minutes

Before the talk, open the site, Swagger, the [tests](tests/test_api.py) and the [SQL schema](app/schema.sql). Prepare a demo reader account and a separate coordinator account. Use a normal and a private window for independent sign-ins. Choose tomorrow or the nearest future weekday. During the demo, write down the room ID, the chosen time and the ID of the created booking. Use this one record to explain the architecture.

| Time | Action on screen | What to say in your own words |
|---|---|---|
| 00:00–01:00 | Open the first-floor plan and switch to the second | "We are solving the problem of allocating four rooms. Each room has a schedule and an allowed group size." Name the two room types |
| 01:00–03:00 | Choose G1 on the plan, show the form, sign in as a reader, choose a future slot and 4 participants | Show that the selected room is kept after sign-in. Confirm the booking and open the personal history |
| 03:00–05:00 | Show the architecture diagram and the requests in Network or Swagger | Lead the audience from the click to `POST /bookings`. Explain where the room ID, date, number of participants and user ID come from |
| 05:00–07:00 | Open the ER diagram and `one_active_booking` in SQL | Explain the two one-to-many relationships. Explain why uniqueness includes the date and why the index covers only active records |
| 07:00–09:00 | Open `current_user` and `cancel`. In Swagger, with the second account's token, try to cancel the demo booking | Explain the email check, password hash, JWT signature, token lifetime and ownership condition. Show the 404 |
| 09:00–11:00 | As the owner, cancel the booking and show the free interval. In the coordinator's window, create, rename and archive a separate demo room | Match the buttons to HTTP methods. Explain why deleting a room preserves history and when the API returns 409 |
| 11:00–13:00 | Run pytest, show `Barrier(2)` and the check of the two responses | Name the test database and explain why it matters to test against a real PostgreSQL here. Show the test results |
| 13:00–14:00 | Open the created history again after refreshing the page, show the named volume in Compose | Distinguish between storing the JWT in the tab and storing domain data in PostgreSQL. Briefly name the command that starts the project |
| 14:00–15:00 | Show one implementation fragment from each team member, or answer an examiner's question | Each person names the part they actually did, one decision of their own and how it was checked |

The plan takes **15 minutes**. If the live demo runs longer, keep the booking and the protection against duplicates, and leave the table of all routes for questions. For the individual part, write the real names and contributions into your notes in advance. The repository itself does not establish who did which work.

### Questions worth rehearsing

| Question | Short answer based on the project |
|---|---|
| Why is it not enough to hide the button for a taken slot? | The user sees a snapshot of availability. Another request may arrive between reading and confirmation. The unique index makes the final decision on write |
| What happens if the same request is sent twice? | The first successful insert returns 201. While the booking is active, another insert for the same room, date and time gives 409 |
| Why have both an index and a lock? | The index guarantees uniqueness. The room row lock also coordinates booking with archiving and with changes that affect capacity |
| Why doesn't cancellation delete the record? | The user keeps their history. The cancellation flag removes the record from the partial index and frees the time |
| Can a reader make themselves a coordinator through a request? | The public model rejects the extra role field, and catalogue operations check the role in the database on the server |
| Does the email ending prove that the address belongs to a student? | It restricts the allowed login format. Confirming ownership of the mailbox would require an email confirmation or university SSO |
| Where is capacity determined, and why does C2 accept 25 people? | The `details` function uses the type and floor. The second-floor conference hall has a minimum of 20 and no domain-specific maximum |
| What happens after a room on the plan is renamed? | The geometric area is linked through `map_position`; the text comes from the current API response. The same physical room opens |
| What does the browser keep if the user reloads the page? | The JWT stays in the tab's `sessionStorage`. The client reads the profile and data from the server again. Bookings are kept in PostgreSQL |
| How can you tell that the problem is permissions rather than sign-in? | 401 indicates an authentication problem. 403 means the user is known but the operation requires a coordinator. For someone else's booking, the owner query returns 404 |
| What could be improved next? | Confirm email ownership through the university provider and add a browser test of the full path "plan → sign-in → slot → cancellation" |

### Mapping to the assessment criteria

| Criterion | Points in the assignment | What to present |
|---|---:|---|
| Front end and accessibility | 6 | Floor map, labelled buttons, keyboard focus, loading, empty-history and error states |
| FastAPI and integration | 8 | One request from the Network tab, the same route in Swagger and the corresponding Python function |
| PostgreSQL and data persistence | 6 | Tables, foreign keys, the partial unique index, history after a restart |
| Authentication and authorisation | 8 | SDU registration, JWT, the coordinator role, the record ownership check |
| Reliability, tests and reproducibility | 4 | Test PostgreSQL, two simultaneous requests, the run commands from the README |
| Individual explanation and defence | 8 | Each member explains their actual contribution and shows how the result was checked |
| **Total for the criteria** | **40** | Points are awarded based on the defence |

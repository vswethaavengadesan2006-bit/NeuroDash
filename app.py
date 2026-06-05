from __future__ import annotations

from functools import wraps
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory, session
import mysql.connector
from mysql.connector import Error
from werkzeug.security import check_password_hash, generate_password_hash


BASE_DIR = Path(__file__).resolve().parent

app = Flask(__name__, static_folder=str(BASE_DIR), static_url_path="")
app.config["SECRET_KEY"] = "neurodash_contest_secret_key_change_me"

DB_CONFIG = {
    "host": "127.0.0.1",
    "database": "neurodash_contest",
    "user": "root",
    "password": "Vswe@2006",
}


def json_response(success: bool, message: str | None = None, status_code: int = 200, **kwargs):
    payload = {"success": success}
    if message is not None:
        payload["message"] = message
    payload.update(kwargs)
    return jsonify(payload), status_code


def get_db_connection():
    return mysql.connector.connect(**DB_CONFIG)


def current_user():
    user_id = session.get("user_id")
    username = session.get("username")
    if not user_id or not username:
        return None
    return {"id": int(user_id), "username": username}


def login_required(route):
    @wraps(route)
    def wrapper(*args, **kwargs):
        user = current_user()
        if not user:
            return json_response(False, "Please login first.", 401)
        return route(*args, **kwargs)

    return wrapper


@app.route("/")
def serve_index():
    return send_from_directory(BASE_DIR, "index.html")


@app.get("/api/me")
def me():
    user = current_user()
    if not user:
        return json_response(False, "No active session.", 401)
    return json_response(True, user=user)


@app.post("/api/signup")
def signup():
    payload = request.get_json(silent=True) or {}
    username = str(payload.get("username", "")).strip()
    password = str(payload.get("password", ""))

    if not username or not password:
        return json_response(False, "Username and password are required.", 422)

    if not username.replace("_", "").isalnum() or not 3 <= len(username) <= 20:
        return json_response(False, "Username must be 3-20 characters and use only letters, numbers, or underscore.", 422)

    if len(password) < 6:
        return json_response(False, "Password must be at least 6 characters.", 422)

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        cursor.execute("SELECT id FROM users WHERE username = %s LIMIT 1", (username,))
        if cursor.fetchone():
            return json_response(False, "That username is already taken.", 409)

        password_hash = generate_password_hash(password)
        cursor.execute(
            """
            INSERT INTO users (username, password_hash, created_at, last_login_at)
            VALUES (%s, %s, NOW(), NOW())
            """,
            (username, password_hash),
        )
        connection.commit()
        user_id = cursor.lastrowid
    except Error as error:
        return json_response(False, f"Database error: {error}", 500)
    finally:
        if "cursor" in locals():
            cursor.close()
        if "connection" in locals() and connection.is_connected():
            connection.close()

    session["user_id"] = int(user_id)
    session["username"] = username
    return json_response(True, "Account created successfully.", user={"id": int(user_id), "username": username})


@app.post("/api/login")
def login():
    payload = request.get_json(silent=True) or {}
    username = str(payload.get("username", "")).strip()
    password = str(payload.get("password", ""))

    if not username or not password:
        return json_response(False, "Username and password are required.", 422)

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            "SELECT id, username, password_hash FROM users WHERE username = %s LIMIT 1",
            (username,),
        )
        user = cursor.fetchone()
        if not user or not check_password_hash(user["password_hash"], password):
            return json_response(False, "Invalid username or password.", 401)

        cursor.execute("UPDATE users SET last_login_at = NOW() WHERE id = %s", (user["id"],))
        connection.commit()
    except Error as error:
        return json_response(False, f"Database error: {error}", 500)
    finally:
        if "cursor" in locals():
            cursor.close()
        if "connection" in locals() and connection.is_connected():
            connection.close()

    session["user_id"] = int(user["id"])
    session["username"] = user["username"]
    return json_response(True, "Login successful.", user={"id": int(user["id"]), "username": user["username"]})


@app.post("/api/logout")
def logout():
    session.clear()
    return json_response(True, "Logout successful.")


@app.get("/api/leaderboard")
def leaderboard():
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT
                u.username,
                MAX(s.score) AS best_score,
                COUNT(s.id) AS games_played
            FROM users u
            INNER JOIN scores s ON s.user_id = u.id
            GROUP BY u.id, u.username
            ORDER BY best_score DESC, games_played ASC, u.username ASC
            LIMIT 3
            """
        )
        rows = cursor.fetchall()
    except Error as error:
        return json_response(False, f"Database error: {error}", 500)
    finally:
        if "cursor" in locals():
            cursor.close()
        if "connection" in locals() and connection.is_connected():
            connection.close()

    return json_response(True, leaderboard=rows)


@app.post("/api/submit-score")
@login_required
def submit_score():
    payload = request.get_json(silent=True) or {}
    score = int(payload.get("score", 0))
    completed_levels = int(payload.get("completed_levels", 0))
    user = current_user()

    if score < 0:
        return json_response(False, "Score must be zero or higher.", 422)

    try:
        connection = get_db_connection()
        cursor = connection.cursor()
        cursor.execute(
            """
            INSERT INTO scores (user_id, score, completed_levels, played_at)
            VALUES (%s, %s, %s, NOW())
            """,
            (user["id"], score, completed_levels),
        )
        connection.commit()
    except Error as error:
        return json_response(False, f"Database error: {error}", 500)
    finally:
        if "cursor" in locals():
            cursor.close()
        if "connection" in locals() and connection.is_connected():
            connection.close()

    return json_response(True, "Score saved to leaderboard.")


@app.get("/api/player-stats")
@login_required
def player_stats():
    user = current_user()

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT
                COALESCE(MAX(score), 0) AS best_score,
                COUNT(id) AS games_played,
                COALESCE(ROUND(AVG(score), 0), 0) AS average_score
            FROM scores
            WHERE user_id = %s
            """,
            (user["id"],),
        )
        stats = cursor.fetchone()
    except Error as error:
        return json_response(False, f"Database error: {error}", 500)
    finally:
        if "cursor" in locals():
            cursor.close()
        if "connection" in locals() and connection.is_connected():
            connection.close()

    return json_response(True, stats=stats)


@app.get("/<path:path>")
def serve_static(path: str):
    return send_from_directory(BASE_DIR, path)


if __name__ == "__main__":
    app.run(debug=True, port=5000)

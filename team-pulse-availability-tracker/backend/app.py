import os
import sqlite3
from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import BadRequest

from database import (
    get_all_members,
    get_database_path,
    init_db,
    update_member_availability,
)


def create_app() -> Flask:
    app = Flask(__name__)

    allowed_origins_raw = os.environ.get("CORS_ORIGINS", "*").strip()
    if allowed_origins_raw == "*" or not allowed_origins_raw:
        cors_origins = "*"
    else:
        cors_origins = [
            origin.strip()
            for origin in allowed_origins_raw.split(",")
            if origin.strip()
        ]

    CORS(
        app,
        resources={
            r"/*": {
                "origins": cors_origins,
                "methods": ["GET", "PATCH", "OPTIONS"],
                "allow_headers": ["Content-Type", "Authorization"],
            }
        },
    )

    init_db()

    @app.get("/health")
    def health_check():
        try:
            members = get_all_members()
            return (
                jsonify(
                    {
                        "status": "ok",
                        "service": "team-pulse-backend",
                        "database": "connected",
                        "member_count": len(members),
                    }
                ),
                200,
            )
        except sqlite3.Error as exc:
            return (
                jsonify(
                    {
                        "status": "error",
                        "service": "team-pulse-backend",
                        "database": "error",
                        "error": f"Database health check failed: {str(exc)}",
                    }
                ),
                500,
            )

    @app.get("/members")
    def list_members():
        try:
            members = get_all_members()
            return jsonify({"members": members}), 200
        except sqlite3.Error as exc:
            return (
                jsonify(
                    {
                        "error": "Database error while retrieving team members.",
                        "details": str(exc),
                    }
                ),
                500,
            )
        except Exception as exc:
            return (
                jsonify(
                    {
                        "error": "Unexpected server error while retrieving team members.",
                        "details": str(exc),
                    }
                ),
                500,
            )

    @app.patch("/members/<int:member_id>")
    def patch_member(member_id: int):
        if member_id <= 0:
            return jsonify({"error": "Member ID must be a positive integer."}), 400

        try:
            payload = request.get_json(force=False, silent=False)
        except BadRequest:
            return (
                jsonify({"error": "Invalid JSON body. Expected application/json."}),
                400,
            )

        if not isinstance(payload, dict):
            return (
                jsonify({"error": "Request body must be a JSON object."}),
                400,
            )

        if "available" not in payload:
            return (
                jsonify({"error": "Missing required field 'available'."}),
                400,
            )

        available_value = payload["available"]
        if not isinstance(available_value, bool):
            return (
                jsonify(
                    {
                        "error": "Field 'available' must be a strict boolean (true or false)."
                    }
                ),
                400,
            )

        try:
            updated_member = update_member_availability(member_id, available_value)
            if updated_member is None:
                return (
                    jsonify({"error": f"Team member with id {member_id} not found."}),
                    404,
                )

            return jsonify({"member": updated_member}), 200
        except sqlite3.Error as exc:
            return (
                jsonify(
                    {
                        "error": "Failed to persist availability update in database.",
                        "details": str(exc),
                    }
                ),
                500,
            )
        except Exception as exc:
            return (
                jsonify(
                    {
                        "error": "Unexpected error while updating availability.",
                        "details": str(exc),
                    }
                ),
                500,
            )

    @app.errorhandler(404)
    def handle_not_found(_error):
        return jsonify({"error": "Requested endpoint not found."}), 404

    @app.errorhandler(405)
    def handle_method_not_allowed(_error):
        return jsonify({"error": "HTTP method not allowed for this endpoint."}), 405

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug_mode = os.environ.get("FLASK_DEBUG", "false").lower() == "true"
    print(f"TEAM PULSE Flask API starting on port {port} (DB: {get_database_path()})")
    app.run(host="0.0.0.0", port=port, debug=debug_mode)

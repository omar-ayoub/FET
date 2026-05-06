"""CLI to create the first admin employee.

Usage:
    python -m app.cli.create_admin --name "Omar" --email "admin@pillars.app" --password "secure_password"
"""
import argparse
import asyncio
import sys

import bcrypt

from app.database import create_db_engine, get_session_maker, close_db_engine
from app.models.employee import Employee


async def _create_admin(name: str, email: str, password: str) -> None:
    create_db_engine()
    session_maker = get_session_maker()

    async with session_maker() as session:
        from sqlalchemy import select

        # Check if email already exists
        stmt = select(Employee).where(Employee.email == email.lower())
        result = await session.execute(stmt)
        existing = result.scalar_one_or_none()

        if existing:
            if existing.is_admin:
                print(f"Admin '{name}' ({email}) already exists (id={existing.id}).")
                return
            # Upgrade existing employee to admin
            existing.is_admin = True
            existing.admin_password_hash = bcrypt.hashpw(
                password.encode(), bcrypt.gensalt()
            ).decode()
            await session.commit()
            print(f"Upgraded employee '{name}' (id={existing.id}) to admin.")
            return

        password_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
        admin_password_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

        employee = Employee(
            name=name,
            email=email.lower(),
            password_hash=password_hash,
            is_active=True,
            is_admin=True,
            admin_password_hash=admin_password_hash,
            account_status="active",
        )
        session.add(employee)
        await session.commit()
        print(f"Admin '{name}' ({email}) created (id={employee.id}).")

    await close_db_engine()


def main() -> None:
    parser = argparse.ArgumentParser(description="Create an admin employee")
    parser.add_argument("--name", required=True, help="Employee name")
    parser.add_argument("--email", required=True, help="Admin email address")
    parser.add_argument("--password", required=True, help="Admin password")
    args = parser.parse_args()

    if len(args.password) < 6:
        print("ERROR: Password must be at least 6 characters.")
        sys.exit(1)

    asyncio.run(_create_admin(args.name, args.email, args.password))


if __name__ == "__main__":
    main()

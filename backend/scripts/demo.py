"""Fill a seeded database with realistic demo data so every screen has something to show. Safe to re-run.

Run from backend/ after the seed:

    python -m scripts.seed
    python -m scripts.demo

Creates demo staff (one per role), 14 patients, four weeks of appointment history with queue times (for the
reports), a live queue for today at the first branch, upcoming bookings (which also create notifications),
and a couple of low-stock alerts. Everything uses @example.com addresses and obviously fake ID numbers.
Do not run this against a real clinic's database.
"""
import random
import secrets
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import func, select

from app.core.audit import write_audit
from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.modules.accounts.models import Membership, Patient, Role, Staff, StaffBranch, StaffRole
from app.modules.appointments import service as appts
from app.modules.appointments.models import Appointment, AppointmentSlot
from app.modules.branches.models import Branch
from app.modules.inventory import service as inventory
from app.modules.inventory.models import BranchStock, InventoryItem
from app.modules.queue.models import QueueCounter, QueueEntry, VisitRecord
from app.modules.services.models import BranchService

PASSWORD = "DemoPass123!"
EMAIL_DOMAIN = "clinicconnect.example.com"

STAFF = [
    ("Thabo", "Mokoena", "reception", "receptionist", "first"),
    ("Naledi", "Dlamini", "nurse", "nurse", "first"),
    ("Sipho", "Nkosi", "doctor", "doctor", "first"),
    ("Pieter", "van Wyk", "manager", "clinic_manager", "all"),
    ("Aisha", "Patel", "inventory", "inventory_manager", "all"),
]
PATIENTS = [
    ("Thandi", "Nkosi"), ("Sipho", "Dube"), ("Lerato", "Mahlangu"), ("Johan", "Botha"), ("Zanele", "Khumalo"),
    ("Michael", "Naidoo"), ("Nomsa", "Sithole"), ("Kabelo", "Molefe"), ("Ayesha", "Moosa"), ("Pule", "Radebe"),
    ("Anele", "Zulu"), ("Chantel", "Jacobs"), ("Tumelo", "Mthembu"), ("Fatima", "Cassim"),
]


def local_dt(d: date, t: time) -> datetime:
    return datetime.combine(d, t, tzinfo=ZoneInfo(get_settings().clinic_timezone))


def get_or_create_slot(db, bs: BranchService, d: date, start: time, minutes: int, capacity: int = 3) -> AppointmentSlot:
    slot = db.scalar(select(AppointmentSlot).where(AppointmentSlot.branch_service_id == bs.branch_service_id, AppointmentSlot.slot_date == d, AppointmentSlot.start_time == start))
    if slot is None:
        end = (datetime.combine(d, start) + timedelta(minutes=minutes)).time()
        slot = AppointmentSlot(branch_service_id=bs.branch_service_id, slot_date=d, start_time=start, end_time=end, capacity=capacity)
        db.add(slot)
        db.flush()
    return slot


def make_staff(db, admin: Staff, branches: list[Branch]) -> dict[str, Staff]:
    out = {}
    for first, last, local, role, scope in STAFF:
        email = f"{local}@{EMAIL_DOMAIN}"
        s = db.scalar(select(Staff).where(Staff.email == email))
        if s is None:
            s = Staff(first_name=first, last_name=last, email=email, password_hash=hash_password(PASSWORD))
            s.roles.append(StaffRole(role=db.scalar(select(Role).where(Role.role_name == role))))
            for b in branches if scope == "all" else branches[:1]:
                s.branches.append(StaffBranch(branch_id=b.branch_id))
            db.add(s)
            db.flush()
            write_audit(db, actor_staff_id=admin.staff_id, action="staff.create", entity_type="staff", entity_id=s.staff_id, details={"email": email, "roles": [role]})
        out[local] = s
    return out


def make_patients(db) -> list[Patient]:
    pw = hash_password(PASSWORD)
    out = []
    for i, (first, last) in enumerate(PATIENTS, start=1):
        email = f"{first.lower()}.{last.lower().replace(' ', '')}@example.com"
        p = db.scalar(select(Patient).where(Patient.email == email))
        if p is None:
            p = Patient(
                first_name=first, last_name=last, id_number=f"DEMO{i:09d}", date_of_birth=date(1970 + i * 2 % 35, (i % 12) + 1, (i * 3 % 27) + 1),
                email=email, phone=f"0829{i:06d}", password_hash=pw, consent_given_at=datetime.now().astimezone(), privacy_notice_version=get_settings().privacy_notice_version,
            )
            db.add(p)
            db.flush()
            db.add(Membership(patient_id=p.patient_id, membership_number=f"CC{p.patient_id:08d}", qr_token=secrets.token_urlsafe(24), issued_date=date.today()))
        out.append(p)
    db.flush()
    return out


def make_history(db, patients: list[Patient], staff: dict[str, Staff], rng: random.Random) -> int:
    if db.scalar(select(func.count()).select_from(Appointment).where(Appointment.appointment_reference.like("DEMO-H%"))):
        return 0
    today = appts.now_local().date()
    nurse = staff["nurse"]
    counter = 0
    bs_rows = db.scalars(select(BranchService)).all()
    by_branch: dict[int, list[BranchService]] = {}
    for bs in bs_rows:
        by_branch.setdefault(bs.branch_id, []).append(bs)
    for back in range(28, 0, -1):
        d = today - timedelta(days=back)
        if d.weekday() == 6:  # closed on Sundays
            continue
        for branch_id, services in by_branch.items():
            if db.scalar(select(func.count()).select_from(QueueEntry).where(QueueEntry.branch_id == branch_id, QueueEntry.queue_date == d)):
                continue  # real data already exists for this day: leave it alone
            made: list[tuple[Appointment, AppointmentSlot, int, str]] = []
            day_services = rng.sample(services, k=min(3, len(services)))
            for bs in day_services:
                minutes = bs.service.estimated_duration_min
                for k in range(rng.randint(3, 6)):
                    start = (datetime.combine(d, time(8, 0)) + timedelta(minutes=30 * k + rng.choice((0, 0, 5)))).time()
                    slot = get_or_create_slot(db, bs, d, start, minutes)
                    for patient in rng.sample(patients, k=rng.randint(1, 2)):
                        status = rng.choices(["completed", "cancelled", "no_show"], weights=[72, 14, 14])[0]
                        if status != "cancelled" and slot.booked_count >= slot.capacity:
                            continue  # this slot already exists with fewer places: never overfill it
                        counter += 1
                        a = Appointment(appointment_reference=f"DEMO-H{counter:06d}", patient_id=patient.patient_id, slot_id=slot.slot_id, status=status)
                        if status == "cancelled":
                            a.cancelled_at = local_dt(d, start) - timedelta(hours=rng.randint(3, 40))
                            a.cancellation_reason = "Patient cancelled"
                        else:
                            slot.booked_count += 1
                        db.add(a)
                        made.append((a, slot, minutes, status))
            db.flush()
            # queue entries for those who came, numbered in order of arrival
            came = sorted((m for m in made if m[3] == "completed"), key=lambda m: m[1].start_time)
            for number, (a, slot, minutes, _) in enumerate(came, start=1):
                check_in = local_dt(d, slot.start_time) - timedelta(minutes=rng.randint(0, 15))
                called = check_in + timedelta(minutes=rng.randint(4, 28))
                started = called + timedelta(minutes=rng.randint(1, 3))
                done = started + timedelta(minutes=max(5, minutes + rng.randint(-3, 5)))
                db.add(QueueEntry(appointment_id=a.appointment_id, branch_id=branch_id, queue_date=d, queue_number=number, queue_status="completed",
                                  check_in_method=rng.choice(["branch_qr", "branch_qr", "reference"]), called_by_staff_id=nurse.staff_id,
                                  check_in_time=check_in, called_at=called, started_at=started, completed_at=done))
                db.add(VisitRecord(appointment_id=a.appointment_id, staff_id=nurse.staff_id, completed_at=done))
            if came:
                db.add(QueueCounter(branch_id=branch_id, queue_date=d, last_number=len(came)))
    db.flush()
    return counter


def make_live_queue(db, branch: Branch, patients: list[Patient], staff: dict[str, Staff], rng: random.Random) -> bool:
    today = appts.now_local().date()
    if db.scalar(select(func.count()).select_from(QueueEntry).where(QueueEntry.branch_id == branch.branch_id, QueueEntry.queue_date == today)):
        return False  # today already has a queue (demo or real): do not mix
    bs = db.scalar(select(BranchService).join(BranchService.service).where(BranchService.branch_id == branch.branch_id).order_by(BranchService.service_id))
    now = datetime.now().astimezone()
    nurse = staff["nurse"]
    # (queue status, minutes since check-in)
    plan = [("completed", 58), ("in_service", 34), ("called", 22), ("waiting", 15), ("waiting", 9), ("waiting", 3)]
    start_minute = 8 * 60
    for i, (qstatus, ago) in enumerate(plan, start=1):
        patient = patients[(i * 2) % len(patients)]
        offset = 5 * i
        slot = get_or_create_slot(db, bs, today, (datetime.min + timedelta(minutes=start_minute + offset)).time(), bs.service.estimated_duration_min, capacity=2)
        while slot.booked_count >= slot.capacity:  # an existing slot may already be full
            offset += 1
            slot = get_or_create_slot(db, bs, today, (datetime.min + timedelta(minutes=start_minute + offset)).time(), bs.service.estimated_duration_min, capacity=2)
        astatus = {"completed": "completed", "in_service": "in_progress"}.get(qstatus, "checked_in")
        a = Appointment(appointment_reference=f"DEMO-T{today:%Y%m%d}{i}", patient_id=patient.patient_id, slot_id=slot.slot_id, status=astatus)
        slot.booked_count += 1
        db.add(a)
        db.flush()
        check_in = now - timedelta(minutes=ago)
        e = QueueEntry(appointment_id=a.appointment_id, branch_id=branch.branch_id, queue_date=today, queue_number=i, queue_status=qstatus,
                       check_in_method="branch_qr", check_in_time=check_in)
        if qstatus in ("called", "in_service", "completed"):
            e.called_by_staff_id = nurse.staff_id
            e.called_at = check_in + timedelta(minutes=8)
        if qstatus in ("in_service", "completed"):
            e.started_at = check_in + timedelta(minutes=10)
        if qstatus == "completed":
            e.completed_at = check_in + timedelta(minutes=25)
            db.add(VisitRecord(appointment_id=a.appointment_id, staff_id=nurse.staff_id, completed_at=e.completed_at))
        db.add(e)
    counter = db.get(QueueCounter, (branch.branch_id, today))
    if counter is None:
        db.add(QueueCounter(branch_id=branch.branch_id, queue_date=today, last_number=len(plan)))
    else:
        counter.last_number = max(counter.last_number, len(plan))
    return True


def make_upcoming(db, branch: Branch, patients: list[Patient], rng: random.Random) -> int:
    future = db.scalar(
        select(func.count()).select_from(Appointment).join(AppointmentSlot).where(
            Appointment.patient_id.in_([p.patient_id for p in patients]), Appointment.status == "booked", AppointmentSlot.slot_date > appts.now_local().date()
        )
    )
    if future:
        return 0
    created = 0
    tomorrow = appts.now_local().date() + timedelta(days=1)
    bs_rows = db.scalars(select(BranchService).where(BranchService.branch_id == branch.branch_id)).all()
    for patient in patients[:8]:
        bs = rng.choice(bs_rows)
        day = tomorrow + timedelta(days=rng.randint(0, 4))
        slots = db.scalars(select(AppointmentSlot).where(AppointmentSlot.branch_service_id == bs.branch_service_id, AppointmentSlot.slot_date == day).order_by(AppointmentSlot.start_time)).all()
        slots = [s for s in slots if s.booked_count < s.capacity and not str(s.start_time).startswith("08:0")]
        if not slots:
            continue
        try:
            appts.book_slot(db, patient.patient_id, rng.choice(slots).slot_id)
            created += 1
        except HTTPException:
            db.rollback()
    return created


def make_low_stock(db, staff: dict[str, Staff]) -> list[str]:
    done = []
    for branch_idx, item_name, reason in ((0, "Flu vaccine dose", "Busy flu season"), (1, "Glucose test strip", "Wellness drive at the mall")):
        branches = db.scalars(select(Branch).order_by(Branch.branch_id)).all()
        item = db.scalar(select(InventoryItem).where(InventoryItem.item_name == item_name))
        stock = db.scalar(select(BranchStock).where(BranchStock.branch_id == branches[branch_idx].branch_id, BranchStock.item_id == item.item_id))
        if stock and stock.quantity >= stock.minimum_quantity:
            inventory.apply_movement(db, stock, staff["inventory"].staff_id, "used", -(stock.quantity - 6), reason)
            done.append(f"{item_name} at {branches[branch_idx].branch_name}")
    return done


def main() -> None:
    rng = random.Random(2026)
    with SessionLocal() as db:
        branches = db.scalars(select(Branch).order_by(Branch.branch_id)).all()
        admin = db.scalar(select(Staff).order_by(Staff.staff_id))
        if not branches or admin is None:
            raise SystemExit("Run `python -m scripts.seed` first.")
        staff = make_staff(db, admin, branches)
        patients = make_patients(db)
        history = make_history(db, patients, staff, rng)
        live = make_live_queue(db, branches[0], patients, staff, rng)
        db.commit()
        upcoming = make_upcoming(db, branches[0], patients, rng)
        low = make_low_stock(db, staff)
        db.commit()
    print(f"Demo data ready: {history} past appointments, live queue {'created' if live else 'already there'}, {upcoming} upcoming bookings, low stock: {', '.join(low) or 'already set'}.")
    print(f"\nStaff logins (password {PASSWORD}):")
    for _, _, local, role, _ in STAFF:
        print(f"  {local}@{EMAIL_DOMAIN:<28} {role}")
    print(f"Patient logins (password {PASSWORD}): thandi.nkosi@example.com, sipho.dube@example.com, ...")


if __name__ == "__main__":
    main()

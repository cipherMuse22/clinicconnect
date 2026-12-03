from tests.test_queue import API, booked_patient, check_in, nurse, reception
from tests.test_appointments import world  # noqa: F401  (fixture)


def test_board_is_public_and_shows_numbers_only(client, world):
    a, _ = booked_patient(client, world, 1)
    b, _ = booked_patient(client, world, 2, minutes=35)
    c, _ = booked_patient(client, world, 3, minutes=40)
    for h in (a, b, c):
        check_in(client, h)

    empty_before = client.get(f"{API}/branches/1/queue/board")  # no Authorization header at all
    assert empty_before.status_code == 200
    body = empty_before.json()
    assert body["serving"] == [] and body["waiting"] == [1, 2, 3] and body["waiting_count"] == 3

    n = nurse(client, world["db"])
    assert client.post(f"{API}/branches/1/queue/call-next", headers=n).status_code == 200
    body = client.get(f"{API}/branches/1/queue/board").json()
    assert body["serving"] == [{"queue_number": 1, "status": "called"}]
    assert body["waiting"] == [2, 3] and body["waiting_count"] == 2
    # nothing that identifies a patient is exposed
    text = str(body).lower()
    for forbidden in ("name", "phone", "email", "reference", "apt-"):
        assert forbidden not in text.replace("branch_name", "")


def test_board_unknown_branch_is_404(client, world):
    assert client.get(f"{API}/branches/999/queue/board").status_code == 404


def test_board_ignores_other_branches(client, world):
    a, _ = booked_patient(client, world, 1)
    check_in(client, a)
    reception(client, world["db"])
    assert client.get(f"{API}/branches/2/queue/board").json()["waiting"] == []


def test_admin_can_create_a_doctor(client, seeded, db_session):
    """A doctor role can be assigned and the doctor can sign in."""
    from tests.conftest import make_staff, staff_token

    make_staff(db_session, "admin@clinic.example.com", "system_admin")
    h = {"Authorization": f"Bearer {staff_token(client, 'admin@clinic.example.com')}"}
    r = client.post(
        f"{API}/admin/staff",
        headers=h,
        json={"first_name": "Zola", "last_name": "Mbeki", "email": "doctor@clinic.example.com", "password": "Passw0rd!x", "roles": ["doctor"], "branch_ids": []},
    )
    assert r.status_code == 201, r.text
    assert "doctor" in r.json()["role_names"]
    assert staff_token(client, "doctor@clinic.example.com", "Passw0rd!x")

import pytest

from tests.conftest import USER_A, USER_B, auth, make_token

URL = "/api/v1/me"

VALID_ONBOARDING = {
    "display_name": "Asha",
    "skill_level": "beginner",
    "hours_per_day": 2,
    "working_days": [1, 2, 3, 4, 5],
    "timezone": "Asia/Kolkata",
    "reminder_time": "19:30:00",
    "onboarding_completed": True,
}


async def test_requires_auth(db_client):
    assert (await db_client.get(URL)).status_code == 401
    assert (await db_client.patch(URL, json={})).status_code == 401


async def test_non_uuid_subject_rejected(db_client):
    r = await db_client.get(URL, headers={"Authorization": f"Bearer {make_token('not-a-uuid')}"})
    assert r.status_code == 401


async def test_get_creates_default_profile(db_client):
    r = await db_client.get(URL, headers=auth())
    assert r.status_code == 200
    body = r.json()
    assert body["id"] == USER_A
    assert body["onboarding_completed"] is False
    assert body["timezone"] == "UTC"
    assert body["notif_enabled"] is True
    assert body["working_days"] is None


async def test_get_is_idempotent(db_client):
    first = (await db_client.get(URL, headers=auth())).json()
    second = (await db_client.get(URL, headers=auth())).json()
    assert first == second


async def test_full_onboarding_patch(db_client):
    r = await db_client.patch(URL, json=VALID_ONBOARDING, headers=auth())
    assert r.status_code == 200
    body = r.json()
    assert body["onboarding_completed"] is True
    assert body["working_days"] == [1, 2, 3, 4, 5]
    assert body["reminder_time"] == "19:30:00"
    assert body["hours_per_day"] == 2
    # persisted
    again = (await db_client.get(URL, headers=auth())).json()
    assert again == body


async def test_partial_patch_keeps_other_fields(db_client):
    await db_client.patch(URL, json=VALID_ONBOARDING, headers=auth())
    r = await db_client.patch(URL, json={"notif_enabled": False}, headers=auth())
    assert r.json()["notif_enabled"] is False
    assert r.json()["display_name"] == "Asha"


async def test_working_days_deduped_and_sorted(db_client):
    r = await db_client.patch(URL, json={"working_days": [5, 1, 1, 3]}, headers=auth())
    assert r.json()["working_days"] == [1, 3, 5]


@pytest.mark.parametrize(
    "payload",
    [
        {"hours_per_day": 0},
        {"hours_per_day": 17},
        {"working_days": []},
        {"working_days": [0]},
        {"working_days": [8]},
        {"skill_level": "expert"},
        {"timezone": "Mars/Phobos"},
        {"display_name": "   "},
        {"quiet_hours_start": "22:00:00"},  # needs its pair
        {"unknown_field": 1},
        {"timezone": None},
    ],
)
async def test_invalid_patch_rejected(db_client, payload):
    r = await db_client.patch(URL, json=payload, headers=auth())
    assert r.status_code == 422
    assert set(r.json()) == {"code", "message", "details"}


async def test_quiet_hours_pair_accepted(db_client):
    r = await db_client.patch(
        URL, json={"quiet_hours_start": "22:00:00", "quiet_hours_end": "07:00:00"}, headers=auth()
    )
    assert r.status_code == 200
    assert r.json()["quiet_hours_end"] == "07:00:00"


async def test_cannot_complete_onboarding_with_missing_fields(db_client):
    r = await db_client.patch(URL, json={"onboarding_completed": True}, headers=auth())
    assert r.status_code == 422
    assert "missing" in r.json()["message"]
    # and nothing was saved as completed
    assert (await db_client.get(URL, headers=auth())).json()["onboarding_completed"] is False


async def test_users_are_isolated(db_client):
    await db_client.patch(URL, json=VALID_ONBOARDING, headers=auth(USER_A))
    b = (await db_client.get(URL, headers=auth(USER_B))).json()
    assert b["id"] == USER_B
    assert b["display_name"] is None
    assert b["onboarding_completed"] is False

    await db_client.patch(URL, json={"display_name": "Ben"}, headers=auth(USER_B))
    a = (await db_client.get(URL, headers=auth(USER_A))).json()
    assert a["display_name"] == "Asha"


async def test_body_cannot_set_id(db_client):
    r = await db_client.patch(URL, json={"id": USER_B}, headers=auth(USER_A))
    assert r.status_code == 422

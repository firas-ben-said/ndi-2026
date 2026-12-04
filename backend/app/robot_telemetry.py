"""Robot gateway for lab devices and external observation classifiers."""

from collections import deque
from datetime import datetime, timedelta
from hmac import compare_digest
from os import getenv
from threading import RLock
from typing import Annotated, Literal, get_args

from fastapi import APIRouter, Header, HTTPException, Request, status
from pydantic import AwareDatetime, Field

from app.deps import Now
from app.mission_telemetry import Position, Reading, RobotReading

RobotId = Literal["CH2019", "QrX16"]
Hazard = Literal[
    "snake", "scorpion", "oryx", "ostrich", "jackal", "agama", "sandstorm", "rockfall", "flood", "soft-sand"
]
MAX_AGE = timedelta(minutes=2)
FRESHNESS_SECONDS = 10


class Observation(Reading):
    kind: Hazard
    confidence: Annotated[float, Field(ge=0, le=1)] | None = None


class EnvironmentReading(Reading):
    air_temp_c: Annotated[float, Field(ge=-80, le=80)] | None = None
    humidity_pct: Annotated[float, Field(ge=0, le=100)] | None = None
    wind_kmh: Annotated[float, Field(ge=0, le=400)] | None = None
    visibility_m: Annotated[float, Field(ge=0, le=100_000)] | None = None


class DevicePacket(Reading):
    sequence: Annotated[int, Field(ge=0, le=2**53 - 1)]
    observed_at: AwareDatetime
    position: Position
    reading: RobotReading
    observation: Observation | None = None
    environment: EnvironmentReading | None = None


class Receipt(Reading):
    robot: RobotId
    packet: DevicePacket
    received_at: datetime


class DeviceSnapshot(Reading):
    history: tuple[Receipt, ...]
    observations: tuple[Receipt, ...]
    devices: dict[RobotId, Receipt]
    server_time: datetime
    freshness_seconds: int = FRESHNESS_SECONDS


def robot_secret(robot: RobotId) -> str:
    return getenv(f"NAMIB_{robot.upper()}_TOKEN", "")


def configured_robots() -> tuple[RobotId, ...]:
    return tuple(robot for robot in get_args(RobotId) if len(robot_secret(robot)) >= 24)


class RobotTelemetryStore:
    def __init__(self) -> None:
        self.lock = RLock()
        self.devices: dict[RobotId, Receipt] = {}
        self.history: deque[Receipt] = deque(maxlen=120)
        self.observations: deque[Receipt] = deque(maxlen=32)

    def snapshot(self, now: datetime) -> DeviceSnapshot:
        with self.lock:
            return DeviceSnapshot(
                history=tuple(reversed(self.history)),
                observations=tuple(reversed(self.observations)),
                devices=self.devices.copy(),
                server_time=now,
            )

    def receive(self, robot: RobotId, packet: DevicePacket, now: datetime) -> Receipt:
        with self.lock:
            previous = self.devices.get(robot)
            if previous and previous.packet == packet:
                return previous
            if not now - MAX_AGE <= packet.observed_at <= now:
                raise HTTPException(422, "observation timestamp outside acceptance window")
            if previous and (
                packet.sequence <= previous.packet.sequence or packet.observed_at < previous.packet.observed_at
            ):
                raise HTTPException(409, "robot sequence or timestamp is out of order")
            receipt = Receipt(robot=robot, packet=packet, received_at=now)
            self.devices[robot] = receipt
            self.history.append(receipt)
            prior_observation = previous.packet.observation if previous else None
            if packet.observation and (not prior_observation or prior_observation.kind != packet.observation.kind):
                self.observations.append(receipt)
            return receipt


router = APIRouter(prefix="/api/robots", tags=["robot telemetry"])


@router.get("/telemetry")
def robot_telemetry(request: Request, now: Now) -> DeviceSnapshot:
    return request.app.state.robot_telemetry.snapshot(now())


@router.post("/{robot}/telemetry", status_code=status.HTTP_202_ACCEPTED)
def receive_robot_telemetry(
    robot: RobotId,
    packet: DevicePacket,
    request: Request,
    now: Now,
    authorization: Annotated[str | None, Header()] = None,
) -> Receipt:
    secret = robot_secret(robot)
    if len(secret) < 24:
        raise HTTPException(503, "robot gateway not configured")
    provided = authorization or ""
    if not compare_digest(provided.encode(), f"Bearer {secret}".encode()):
        raise HTTPException(401, "invalid robot credentials", headers={"WWW-Authenticate": "Bearer"})
    return request.app.state.robot_telemetry.receive(robot, packet, now())

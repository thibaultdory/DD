from datetime import date
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_parent
from app.models.user import User
from app.models.vacation import Vacation
from app.schemas import VacationCreate, VacationUpdate


router = APIRouter()


def serialize_vacation(vacation: Vacation):
    return {
        "id": str(vacation.id),
        "title": vacation.title,
        "startDate": vacation.start_date.isoformat(),
        "endDate": vacation.end_date.isoformat(),
        "createdBy": str(vacation.created_by),
        "createdAt": vacation.created_at.isoformat(),
    }


def validate_dates(start_date: date, end_date: date) -> None:
    if end_date < start_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vacation end date must be on or after start date",
        )


@router.get("/vacations")
async def get_vacations(
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    del current_user
    stmt = select(Vacation).order_by(Vacation.start_date)
    if start_date is not None:
        stmt = stmt.where(Vacation.end_date >= start_date)
    if end_date is not None:
        stmt = stmt.where(Vacation.start_date <= end_date)
    result = await db.execute(stmt)
    return [serialize_vacation(vacation) for vacation in result.scalars().all()]


@router.post("/vacations", status_code=status.HTTP_201_CREATED)
async def create_vacation(
    vacation_in: VacationCreate,
    parent: User = Depends(require_parent),
    db: AsyncSession = Depends(get_db),
):
    title = vacation_in.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Vacation title is required")
    validate_dates(vacation_in.startDate, vacation_in.endDate)
    vacation = Vacation(
        title=title,
        start_date=vacation_in.startDate,
        end_date=vacation_in.endDate,
        created_by=parent.id,
    )
    db.add(vacation)
    await db.commit()
    await db.refresh(vacation)
    return serialize_vacation(vacation)


@router.put("/vacations/{vacation_id}")
async def update_vacation(
    vacation_id: UUID,
    updates: VacationUpdate,
    parent: User = Depends(require_parent),
    db: AsyncSession = Depends(get_db),
):
    del parent
    vacation = await db.get(Vacation, vacation_id)
    if not vacation:
        raise HTTPException(status_code=404, detail="Vacation not found")

    data = updates.dict(exclude_unset=True)
    title = data.get("title", vacation.title).strip()
    if not title:
        raise HTTPException(status_code=400, detail="Vacation title is required")
    start_date = data.get("startDate", vacation.start_date)
    end_date = data.get("endDate", vacation.end_date)
    validate_dates(start_date, end_date)

    vacation.title = title
    vacation.start_date = start_date
    vacation.end_date = end_date
    await db.commit()
    await db.refresh(vacation)
    return serialize_vacation(vacation)


@router.delete("/vacations/{vacation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_vacation(
    vacation_id: UUID,
    parent: User = Depends(require_parent),
    db: AsyncSession = Depends(get_db),
):
    del parent
    vacation = await db.get(Vacation, vacation_id)
    if not vacation:
        raise HTTPException(status_code=404, detail="Vacation not found")
    await db.delete(vacation)
    await db.commit()

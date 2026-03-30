from __future__ import annotations

from typing import List, Literal, Optional

from pydantic import BaseModel


class AiHealthStatus(BaseModel):
    mode: Literal['live', 'fallback']
    configured: bool
    model: str
    provider: Optional[str ] = None
    lastQuestionSource: Optional[Literal['live', 'fallback', 'mixed', 'none']] = None
    lastQuestionMode: Optional[Literal['idle', 'single', 'boot', 'background']] = None
    lastQuestionBatchCount: Optional[int ] = None
    lastQuestionDurationMs: Optional[int ] = None
    lastError: Optional[str ] = None


class AiReaction(BaseModel):
    text: str
    mood: Literal['watchful', 'delighted', 'supportive', 'alert', 'analytical']
    animation: Literal['idle', 'pulse', 'celebrate', 'scan', 'console']
    priority: Literal['low', 'medium', 'high']
    speak: bool
    source: Literal['live', 'fallback']


class FinaleProfile(BaseModel):
    title: str
    summary: str
    badgeStyle: Literal['nova', 'aurora', 'ember']
    source: Literal['live', 'fallback']


class AiQuestionChoice(BaseModel):
    id: str
    label: str


class MissionQuestion(BaseModel):
    id: str
    topic: str
    prompt: str
    choices: List[AiQuestionChoice]
    correctId: str
    rewardType: Literal['weapon', 'shield', 'overdrive']
    rewardValue: int
    correctInsight: str
    wrongExplanation: str
    source: Literal['live', 'fallback']

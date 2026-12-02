from dataclasses import dataclass, field

@dataclass
class AgentContext:
    conversation_id: str
    student_code: int
    related_document: list[str] = field(default_factory=list)

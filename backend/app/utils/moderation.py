from ..models import StopWord


def contains_stop_words(text: str) -> bool:
    if not text:
        return False
    text_lower = text.lower()
    for sw in StopWord.query.all():
        if sw.word.lower() in text_lower:
            return True
    return False


def get_violations(text: str) -> list:
    if not text:
        return []
    text_lower = text.lower()
    return [sw.word for sw in StopWord.query.all() if sw.word.lower() in text_lower]
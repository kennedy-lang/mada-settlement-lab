"""Limitation des tentatives de connexion : fenêtre glissante en mémoire (un seul processus)."""
import math
import threading
import time
from collections import deque

from .config import get_settings


def login_key(email: str) -> str:
    """Clé de limitation : e-mail normalisé, que le compte existe ou non (pas d'énumération)."""
    return email.strip().lower()[:200]


class LoginRateLimiter:
    def __init__(self, max_failures: int = 5, window_seconds: int = 600, lock_seconds: int = 600,
                 max_keys: int = 10_000, clock=time.monotonic) -> None:
        self._max = max_failures
        self._window = window_seconds
        self._lock_for = lock_seconds
        self._max_keys = max_keys
        self._clock = clock
        self._failures: dict[str, deque[float]] = {}
        self._locked_until: dict[str, float] = {}
        self._mutex = threading.Lock()

    @property
    def max_failures(self) -> int:
        return self._max

    @property
    def tracked(self) -> int:
        with self._mutex:
            return len(self._failures) + len(self._locked_until)

    def retry_after(self, key: str) -> int:
        """Secondes avant la fin du verrou (0 si la clé n'est pas verrouillée)."""
        with self._mutex:
            now = self._clock()
            until = self._locked_until.get(key)
            if until is None:
                return 0
            if until <= now:
                del self._locked_until[key]
                return 0
            return max(1, math.ceil(until - now))

    def register_failure(self, key: str) -> bool:
        """Enregistre un échec. Renvoie True uniquement quand CET échec déclenche le verrou."""
        with self._mutex:
            now = self._clock()
            until = self._locked_until.get(key)
            if until is not None:
                if until > now:
                    return False  # déjà verrouillé : un seul déclenchement
                del self._locked_until[key]
            queue = self._failures.get(key)
            if queue is None:
                while len(self._failures) >= self._max_keys:  # mémoire bornée
                    self._failures.pop(next(iter(self._failures)))
                queue = self._failures[key] = deque()
            while queue and now - queue[0] > self._window:
                queue.popleft()
            queue.append(now)
            if len(queue) >= self._max:
                del self._failures[key]
                self._locked_until[key] = now + self._lock_for
                if len(self._locked_until) > self._max_keys:
                    self._locked_until = {k: v for k, v in self._locked_until.items() if v > now}
                return True
            return False

    def reset(self, key: str) -> None:
        with self._mutex:
            self._failures.pop(key, None)
            self._locked_until.pop(key, None)

    def reset_all(self) -> None:
        with self._mutex:
            self._failures.clear()
            self._locked_until.clear()


def _build() -> LoginRateLimiter:
    s = get_settings()
    return LoginRateLimiter(s.LOGIN_MAX_FAILURES, s.LOGIN_WINDOW_SECONDS, s.LOGIN_LOCK_SECONDS)


login_limiter = _build()

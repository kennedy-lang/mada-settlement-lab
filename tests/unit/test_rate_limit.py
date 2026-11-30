from apps.api.rate_limit import LoginRateLimiter, login_key


class Clock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now

    def advance(self, seconds):
        self.now += seconds


def make(**kw):
    clock = Clock()
    return LoginRateLimiter(max_failures=3, window_seconds=60, lock_seconds=120, clock=clock, **kw), clock


def test_login_key_is_normalized_and_bounded():
    assert login_key("  Victim@Test.LOCAL ") == "victim@test.local"
    assert len(login_key("a" * 500)) == 200


def test_below_threshold_nothing_is_locked():
    lim, _ = make()
    assert lim.register_failure("a") is False
    assert lim.register_failure("a") is False
    assert lim.retry_after("a") == 0


def test_threshold_locks_once():
    lim, _ = make()
    lim.register_failure("a")
    lim.register_failure("a")
    assert lim.register_failure("a") is True
    assert 0 < lim.retry_after("a") <= 120
    assert lim.register_failure("a") is False  # déjà verrouillé : un seul déclenchement


def test_retry_after_counts_down():
    lim, clock = make()
    for _ in range(3):
        lim.register_failure("a")
    assert lim.retry_after("a") == 120
    clock.advance(50)
    assert lim.retry_after("a") == 70


def test_lock_expires_and_counter_restarts():
    lim, clock = make()
    for _ in range(3):
        lim.register_failure("a")
    clock.advance(121)
    assert lim.retry_after("a") == 0
    assert lim.register_failure("a") is False
    assert lim.retry_after("a") == 0


def test_old_failures_leave_the_sliding_window():
    lim, clock = make()
    lim.register_failure("a")
    lim.register_failure("a")
    clock.advance(61)
    assert lim.register_failure("a") is False
    assert lim.retry_after("a") == 0


def test_reset_clears_the_counter():
    lim, _ = make()
    lim.register_failure("a")
    lim.register_failure("a")
    lim.reset("a")
    lim.register_failure("a")
    lim.register_failure("a")
    assert lim.retry_after("a") == 0


def test_keys_are_independent():
    lim, _ = make()
    for _ in range(3):
        lim.register_failure("a")
    assert lim.retry_after("a") > 0
    assert lim.retry_after("b") == 0


def test_memory_is_bounded():
    lim, _ = make(max_keys=3)
    for i in range(50):
        lim.register_failure(f"k{i}")
    assert lim.tracked <= 3

from tests.results_collector import write_results


def pytest_sessionfinish(session, exitstatus):
    write_results()

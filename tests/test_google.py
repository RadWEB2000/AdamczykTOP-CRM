from datetime import date
from server import google_data


def test_import(monkeypatch):
    calls = []

    class Credentials:
        @staticmethod
        def from_service_account_file(*args, **kwargs):
            return object()

    class Response:
        def raise_for_status(self):
            pass

        def json(self):
            return self.data

    class Session:
        def __init__(self, credentials):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            pass

        def post(self, url, json, timeout):
            calls.append((url, json))
            result = Response()
            if "webmasters" in url:
                result.data = {"rows": [
                    {"keys":["2026-01-03"], "clicks":17, "impressions":200, "position":4.3}
                ]}
            else:
                result.data = {"rows": [
                    {"dimensionValues":[{"value":"20260103"}],
                     "metricValues":[{"value":"31"},{"value":"2"}]}
                ]}
            return result

    monkeypatch.setattr(google_data, "Credentials", Credentials)
    monkeypatch.setattr(google_data, "AuthorizedSession", Session)
    monkeypatch.setenv("GOOGLE_APPLICATION_CREDENTIALS", "mock")
    rows = google_data.fetch({"id":8, "gsc":"https://example.com/", "ga":"987"},
                             date(2026,1,1), date(2026,1,3))
    assert len(rows) == 3
    assert rows[-1] == dict(client=8, day=date(2026,1,3), clicks=17, impressions=200,
                            position=4.3, sessions=31, events=2)
    assert "https%3A%2F%2Fexample.com%2F" in calls[0][0]
    assert calls[1][0].endswith("987:runReport")

def test_sitemap_health(monkeypatch):
    class Session:
        def __init__(self, credentials):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            pass

        def get(self, url, timeout):
            assert url.endswith("/sites/sc-domain%3Aexample.com/sitemaps")
            return self

        def raise_for_status(self):
            pass

        def json(self):
            return {"sitemap": [{"errors": "2", "warnings": "3"}, {"warnings":"1"}]}

    monkeypatch.setattr(google_data.Credentials, "from_service_account_file", lambda *args,**kwargs: object())
    monkeypatch.setattr(google_data, "AuthorizedSession", Session)
    monkeypatch.setenv("GOOGLE_APPLICATION_CREDENTIALS", "mock")
    assert google_data.sitemap_health("sc-domain:example.com") == (2,4)
